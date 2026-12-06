"""F5-TTS: монгол үсэг толь бичигт байгаа эсэх, checkpoint ямар толиор сургагдсаныг шалгана.

Хэрэглээ (Colab дээр):
  # 1) Dataset-ийн бичвэрт байгаа ч толь бичигт байхгүй тэмдэгтүүд
  python check_vocab.py --metadata /content/mn_f5/metadata.csv --vocab /content/F5-TTS/src/f5_tts/infer/examples/vocab.txt

  # 2) Checkpoint-ийн толь бичгийн хэмжээ
  python check_vocab.py --ckpt /content/drive/MyDrive/mn_f5_ckpts/model_last.pt --vocab .../vocab.txt
"""

import argparse
from collections import Counter


def read_vocab(path: str) -> list[str]:
    with open(path, encoding="utf-8-sig") as f:
        return f.read().split("\n")


def missing_symbols(metadata: str, vocab: set[str]) -> Counter:
    miss: Counter = Counter()
    with open(metadata, encoding="utf-8-sig") as f:
        for line in f:
            parts = line.rstrip("\n").split("|", 1)
            if len(parts) != 2 or parts[0] == "audio_file":
                continue
            for ch in parts[1]:
                if ch not in vocab:
                    miss[ch] += 1
    return miss


def ckpt_vocab_size(ckpt: str) -> dict[str, tuple]:
    import torch

    if ckpt.endswith(".safetensors"):
        from safetensors.torch import load_file

        sd = load_file(ckpt)
    else:
        obj = torch.load(ckpt, map_location="cpu", weights_only=False)
        sd = obj.get("ema_model_state_dict") or obj.get("model_state_dict") or obj
    return {k: tuple(v.shape) for k, v in sd.items() if "text_embed" in k and getattr(v, "dim", lambda: 0)() == 2}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--vocab", required=True, help="vocab.txt (F5-ийн үндсэн эсвэл таны төслийнх)")
    ap.add_argument("--metadata", help="metadata.csv (audio|text)")
    ap.add_argument("--ckpt", help="model_last.pt эсвэл .safetensors")
    a = ap.parse_args()

    vocab_list = read_vocab(a.vocab)
    vocab = set(vocab_list)
    print(f"Толь бичиг: {a.vocab} — {len(vocab_list)} мөр")

    if a.metadata:
        miss = missing_symbols(a.metadata, vocab)
        if not miss:
            print("✅ Бичвэр дэх бүх тэмдэгт толь бичигт байна.")
        else:
            print("❌ Толь бичигт БАЙХГҮЙ тэмдэгтүүд (тэмдэгт: хэдэн удаа гарсан):")
            for ch, n in miss.most_common():
                print(f"   {ch!r}: {n}")
            print("\nF5 Gradio → 'Vocab Check' таб → Check Vocab → Extend хийж нэмнэ.")
            print("Таслалаар: " + ",".join(ch for ch, _ in miss.most_common()))

    if a.ckpt:
        shapes = ckpt_vocab_size(a.ckpt)
        for k, s in shapes.items():
            print(f"{k}: {s}")
        rows = next(iter(shapes.values()), (0,))[0]
        # F5 толь бичгийн мөр бүр + filler токен (0) → embedding мөр = len(vocab)+1 орчим
        print(f"\nCheckpoint-ийн embedding мөр: {rows}. Толь бичгийн мөр: {len(vocab_list)}.")
        if rows and abs(rows - len(vocab_list)) > 2:
            print("⚠️ Таарахгүй байна: энэ checkpoint өөр толь бичгээр сургагдсан. Inference-д зөв --vocab_file заана уу.")
        else:
            print("Энэ толь бичигтэй таарч байна.")


if __name__ == "__main__":
    main()
