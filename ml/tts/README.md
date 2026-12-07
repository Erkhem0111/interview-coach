# TTS

## MVP (Checkpoint 2, 3): бэлэн `facebook/mms-tts-mon`

Багшийн шийдвэр: TTS-ийг fine-tune хийхгүй. F5-TTS-ийг шинэ хэлэнд чанартай сургахад хэдэн зуун цагийн дуу,
олон хоногийн GPU хэрэгтэй. Backend `TTS_BACKEND=mms` горимоор Meta-ийн бэлэн загварыг ашиглана (CC BY-NC).

- Энэ загварын толь бичигт `ө` байхгүй, оронд нь `ѳ` (fita) байна. `backend/app/services/tts_service.py`-ийн
  `mms_normalize` үүнийг автоматаар хөрвүүлнэ.
- TTS ажиллахгүй бол `TTS_BACKEND=none` болгоно. Тэгвэл frontend асуултыг текстээр харуулна.

## Туршилт (Checkpoint 3-ын дараа, цаг байвал): F5-TTS

Ахлагчийн өмнөх ажил: Common Voice-ийн 5,000 клип (7.56 цаг), F5TTS_v1_Base, ~40 epoch.
F5-ийн үндсэн `vocab.txt`-д ө, ү байхгүй. Үүнийг шалгах:

```bash
python ml/tts/check_vocab.py --vocab .../vocab.txt --metadata .../metadata.csv --ckpt .../model_last.pt
```

Засах: F5 finetune Gradio → **Vocab Check** → Check Vocab → Extend → дахин сургах.
Inference-д `--vocab_file data/mn_char/vocab.txt`-г заавал заана. Backend-д `TTS_BACKEND=f5`.
