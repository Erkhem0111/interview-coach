# STT (Whisper) — Гишүүн 2

## Зорилго
Нээлттэй загвар уншсан ярианд 6–22% WER-тэй ч чөлөөт ярианд ~57% хүртэл унадаг.
Бид ярилцлагын чөлөөт ярианд WER-ийг бууруулна.

## Алхам
1. **Эхлэлийн хэмжилт:** тест хүмүүсийн бичлэг дээр эхлэлийн загвар, Chimege-ийн WER-ийг гаргана.
   ```bash
   python ../../scripts/transcribe.py --model Blgn94/whisper-small-mn-v3 --data_dir test/ --out hyp_base.csv
   python ../../scripts/score.py --ref test/metadata.csv --hyp hyp_base.csv
   ```
2. **Сургах:** `train_whisper.py` (дээд хэсгийн тайлбарыг үз). T4/L4 GPU дээр хэдэн цаг.
3. **Дахин хэмжих:** ижил тест дээр. Үр дүнгээ доорх хүснэгтэд бич.

| Загвар | Тест WER | Тест CER |
| --- | --- | --- |
| Blgn94/whisper-small-mn-v3 (эхлэл) | | |
| Chimege API | | |
| Манай fine-tune | | |

## Өгөгдлийн хуваалт (ХҮНЭЭР)
```
interview_data/
  train/  metadata.csv + wavs/   # 20 хүн
  dev/    metadata.csv + wavs/   # 5 хүн (сургалтын явцад шалгах)
  test/   metadata.csv + wavs/   # 5 хүн (зөвхөн эцсийн хэмжилтэд)
```
Транскриптод гацалтыг `[ааа]`, `[эээ]` гэж тэмдэглэнэ. Ингэвэл загвар гацалтыг бичиж сурна.
