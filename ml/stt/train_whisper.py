"""Whisper-ийг монгол ярилцлагын ярианд fine-tune хийнэ (Гишүүн 2).

Colab дээр:
  pip install -q "transformers>=4.44" datasets accelerate jiwer librosa soundfile peft
  python train_whisper.py \
      --base_model Blgn94/whisper-small-mn-v3 \
      --dataset Blgn94/mongolian-stt-dataset \
      --extra_dir /content/drive/MyDrive/interview_data/train --extra_repeat 3 \
      --eval_dir  /content/drive/MyDrive/interview_data/dev \
      --output_dir /content/drive/MyDrive/whisper-mn-interview \
      --lora --batch 4 --grad_accum 4 --lr 1e-5

Багшийн зөвлөснөөр: lr 1e-5, LoRA + fp16, T4 дээр batch 4, 500 алхам тутам Drive руу хадгална.
ЗӨВХӨН 12/08-ны MVP-ийн дараа.

--extra_dir / --eval_dir: дотор нь metadata.csv ("wavs/a.wav|бичвэр" мөрүүд) ба wav файлууд.
Ярилцлагын өгөгдөл бага тул --extra_repeat-ээр давтан оруулж жинг нь нэмнэ.
dev/test хуваалтыг ХҮНЭЭР хийнэ: тест хүмүүсийн дуу сургалтад огт орохгүй.
"""

import argparse
import os
from dataclasses import dataclass

TEXT_COLS = ["sentence", "text", "transcription", "transcript", "normalized_text", "raw_transcription"]
SR = 16_000


def read_metadata_dir(path: str) -> tuple[list[str], list[str]]:
    audios, texts = [], []
    with open(os.path.join(path, "metadata.csv"), encoding="utf-8-sig") as f:
        for line in f:
            parts = line.rstrip("\n").split("|", 1)
            if len(parts) != 2 or parts[0] in {"audio_file", "file"}:
                continue
            audios.append(os.path.join(path, parts[0]))
            texts.append(parts[1].strip())
    return audios, texts


def find_text_col(columns: list[str]) -> str:
    for c in TEXT_COLS:
        if c in columns:
            return c
    raise ValueError(f"Бичвэрийн багана олдсонгүй: {columns}. --text_col-оор заана уу.")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base_model", default="Blgn94/whisper-small-mn-v3")
    ap.add_argument("--dataset", default="", help="Hugging Face dataset нэр (хоосон байж болно)")
    ap.add_argument("--dataset_split", default="train")
    ap.add_argument("--text_col", default="")
    ap.add_argument("--max_public", type=int, default=20000, help="Нээлттэй өгөгдлөөс авах дээд тоо")
    ap.add_argument("--extra_dir", default="", help="Өөрсдийн ярилцлагын сургалтын өгөгдөл")
    ap.add_argument("--extra_repeat", type=int, default=3)
    ap.add_argument("--eval_dir", default="", help="Өөрсдийн dev өгөгдөл (тест хүмүүсээс өөр)")
    ap.add_argument("--output_dir", required=True)
    ap.add_argument("--epochs", type=float, default=3)
    ap.add_argument("--lr", type=float, default=1e-5)
    ap.add_argument("--batch", type=int, default=4, help="T4 (16GB) дээр 4")
    ap.add_argument("--grad_accum", type=int, default=4, help="Бодит batch = batch × grad_accum")
    ap.add_argument("--lora", action="store_true", help="LoRA (peft) ашиглах — санах ой бага, тогтвортой")
    a = ap.parse_args()

    import jiwer
    import torch
    from datasets import Audio, Dataset, concatenate_datasets, load_dataset
    from transformers import (
        Seq2SeqTrainer,
        Seq2SeqTrainingArguments,
        WhisperForConditionalGeneration,
        WhisperProcessor,
    )

    def from_dir(path: str) -> Dataset:
        audios, texts = read_metadata_dir(path)
        return Dataset.from_dict({"audio": audios, "sentence": texts}).cast_column("audio", Audio(sampling_rate=SR))

    parts = []
    if a.dataset:
        pub = load_dataset(a.dataset, split=a.dataset_split)
        col = a.text_col or find_text_col(pub.column_names)
        pub = pub.rename_column(col, "sentence") if col != "sentence" else pub
        pub = pub.select_columns(["audio", "sentence"]).cast_column("audio", Audio(sampling_rate=SR))
        pub = pub.shuffle(seed=42).select(range(min(a.max_public, len(pub))))
        parts.append(pub)
    if a.extra_dir:
        parts += [from_dir(a.extra_dir)] * a.extra_repeat
    if not parts:
        raise SystemExit("--dataset эсвэл --extra_dir-ийн аль нэгийг заана уу.")
    train = concatenate_datasets(parts).shuffle(seed=42)

    if a.eval_dir:
        dev = from_dir(a.eval_dir)
    else:
        split = train.train_test_split(test_size=0.02, seed=42)
        train, dev = split["train"], split["test"]
    print(f"Сургалт: {len(train)} бичлэг, dev: {len(dev)} бичлэг")

    processor = WhisperProcessor.from_pretrained(a.base_model, language="mongolian", task="transcribe")
    model = WhisperForConditionalGeneration.from_pretrained(a.base_model)
    model.generation_config.language = "mongolian"
    model.generation_config.task = "transcribe"
    model.generation_config.forced_decoder_ids = None
    model.config.use_cache = False
    if a.lora:
        from peft import LoraConfig, get_peft_model

        model = get_peft_model(
            model, LoraConfig(r=32, lora_alpha=64, lora_dropout=0.05, target_modules=["q_proj", "v_proj"], bias="none")
        )
        model.print_trainable_parameters()

    def prepare(batch):
        arr = batch["audio"]["array"]
        batch["input_features"] = processor.feature_extractor(arr, sampling_rate=SR).input_features[0]
        batch["labels"] = processor.tokenizer(batch["sentence"]).input_ids
        batch["seconds"] = len(arr) / SR
        return batch

    cols = ["audio", "sentence"]
    train = train.map(prepare, remove_columns=cols, num_proc=1)
    dev = dev.map(prepare, remove_columns=cols, num_proc=1)
    ok = lambda x: x["seconds"] <= 30 and len(x["labels"]) < 448  # noqa: E731
    train, dev = train.filter(ok), dev.filter(ok)

    decoder_start = model.config.decoder_start_token_id

    @dataclass
    class Collator:
        def __call__(self, features):
            inputs = [{"input_features": f["input_features"]} for f in features]
            batch = processor.feature_extractor.pad(inputs, return_tensors="pt")
            labels = processor.tokenizer.pad([{"input_ids": f["labels"]} for f in features], return_tensors="pt")
            ids = labels["input_ids"].masked_fill(labels.attention_mask.ne(1), -100)
            if (ids[:, 0] == decoder_start).all():
                ids = ids[:, 1:]
            batch["labels"] = ids
            return batch

    def metrics(pred):
        ids = pred.label_ids
        ids[ids == -100] = processor.tokenizer.pad_token_id
        hyp = processor.batch_decode(pred.predictions, skip_special_tokens=True)
        ref = processor.batch_decode(ids, skip_special_tokens=True)
        pairs = [(r.strip().lower(), h.strip().lower()) for r, h in zip(ref, hyp) if r.strip()]
        refs, hyps = zip(*pairs) if pairs else ([""], [""])
        return {"wer": 100 * jiwer.wer(list(refs), list(hyps)), "cer": 100 * jiwer.cer(list(refs), list(hyps))}

    cuda = torch.cuda.is_available()
    args = Seq2SeqTrainingArguments(
        output_dir=a.output_dir,
        per_device_train_batch_size=a.batch,
        per_device_eval_batch_size=a.batch,
        gradient_accumulation_steps=a.grad_accum,
        learning_rate=a.lr,
        warmup_steps=200,
        num_train_epochs=a.epochs,
        gradient_checkpointing=not a.lora,
        fp16=cuda,
        eval_strategy="steps",
        save_strategy="steps",
        eval_steps=500,
        save_steps=500,
        logging_steps=50,
        save_total_limit=2,
        predict_with_generate=True,
        generation_max_length=225,
        load_best_model_at_end=True,
        metric_for_best_model="wer",
        greater_is_better=False,
        report_to="none",
    )
    trainer = Seq2SeqTrainer(
        model=model, args=args, train_dataset=train, eval_dataset=dev, data_collator=Collator(), compute_metrics=metrics
    )
    print("Сургалтын өмнөх dev:", trainer.evaluate())
    trainer.train()
    print("Сургалтын дараах dev:", trainer.evaluate())
    if a.lora:
        model = model.merge_and_unload()  # backend энгийн Whisper шиг ачаалахын тулд нэгтгэнэ
        model.save_pretrained(a.output_dir)
    else:
        trainer.save_model(a.output_dir)
    processor.save_pretrained(a.output_dir)
    print(f"✅ Хадгаллаа: {a.output_dir}. backend/.env-д STT_MODEL={a.output_dir} гэж заана.")


if __name__ == "__main__":
    main()
