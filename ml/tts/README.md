# TTS (F5-TTS) — Ахлагч

## Одоогийн байдал
- v1: Common Voice-ийн 5,000 клип (7.56 цаг), F5TTS_v1_Base fine-tune, ~40 epoch, L4 GPU. Чанар ~70% (чихээр).
- Сэжиг: F5-ийн үндсэн `vocab.txt`-д **ө, ү, Ө, Ү байхгүй**. Сургалт энэ толиор явсан бол загвар о/ө, у/ү-г ялгаж сураагүй.

## 1. Шалгах (5 мин)
```bash
python check_vocab.py --vocab /content/F5-TTS/src/f5_tts/infer/examples/vocab.txt \
  --metadata /content/mn_f5/metadata.csv \
  --ckpt /content/drive/MyDrive/mn_f5_ckpts/model_last.pt
```

## 2. v2: толь бичгээ засаж дахин сургах
1. `f5-tts_finetune-gradio --share` асаана.
2. **Vocab Check** таб → `Check Vocab` → дутуу тэмдэгтүүд (ө, ү…) гарч ирнэ → `Extend`.
   Шинэ толь `data/mn_char/vocab.txt`-д, өргөтгөсөн загвар `ckpts/mn/pretrained_*.safetensors`-д үүснэ.
3. **Train** таб → ердийнхөөрөө сургана. Checkpoint-оо Drive руу хуулж хадгал.
4. Inference-д **заавал** шинэ толио заа:
```bash
f5-tts_infer-cli --model F5TTS_v1_Base --ckpt_file ckpts/mn/model_last.pt \
  --vocab_file data/mn_char/vocab.txt \
  --ref_audio ref.wav --ref_text "..." --gen_text "Өөрийгөө товч танилцуулна уу."
```

## 3. v3: нэг хүний цэвэр хоолой
- Чимээгүй өрөөнд, нэг микрофоноор, нэг хүн ~1,000 өгүүлбэр (~1.5 цаг) уншина.
- Өгүүлбэрийг Common Voice-ийн `validated_sentences.tsv`-ээс авна (CC0).
- Бичлэг бүрийг 24 kHz wav, `metadata.csv`: `wavs/0001.wav|Өгүүлбэр.`
- ө, ү ихтэй өгүүлбэрүүдийг заавал оруул.

## 4. Үнэлэх
| Хувилбар | CER (STT-ээр буцааж уншуулсан) | Сонсогчийн оноо 1–5 (10 хүн) |
| --- | --- | --- |
| v1 | | |
| v2 (ө, ү засвар) | | |
| v3 (нэг хүний хоолой) | | |

CER: 50 тогтмол өгүүлбэрийг TTS-ээр уншуулна → `scripts/transcribe.py`-оор бичвэр болгоно → `scripts/score.py`.
