# STT — гол ML хэсэг (Гишүүн 2)

Нээлттэй загварууд уншсан ярианд сайн ч ярилцлагын чөлөөт ярианд (хурдан, англи нэр томьёо холилдсон) алдаа өндөр гардаг.
Бид өөрсдийн ярилцлагын бичлэг дээр хэмжиж, хамгийн сайныг нь сонгоно. Цаг үлдвэл fine-tune хийнэ.

## 1. Baseline (12/08-аас өмнө эсвэл тэр даруйд)

Өөрсдийн **50–100 ярилцлагын өгүүлбэр** дээр бэлэн загваруудыг харьцуулна.

Зөв транскрипт (reference) бэлдэх хурдан арга: Chimege Protocol (вебээр файл хуулах) эсвэл Chimege API-аар
эхний хувилбарыг гаргаад (~15 секунд тутамд 15₮ орчим), хүн нь засна.

```bash
python scripts/transcribe.py --model Blgn94/whisper-small-mn-v3 --data_dir test/ --out hyp_blgn94.csv
python scripts/transcribe.py --model bayartsogt/whisper-medium-mn-10 --data_dir test/ --out hyp_bayartsogt.csv
python scripts/score.py --ref test/metadata.csv --hyp hyp_blgn94.csv
python scripts/score.py --ref test/metadata.csv --hyp hyp_bayartsogt.csv
```

| Загвар | Манай тест WER | CER | Хурд (CPU, 1 мин аудио) |
| --- | --- | --- | --- |
| Blgn94/whisper-small-mn-v3 | | | |
| bayartsogt/whisper-medium-mn-10 | | | |
| bayartsogt/whisper-large-v2-mn-13 | | | |
| Chimege API (харьцуулах) | | | — |

Хамгийн сайныг нь `backend/.env`-ийн `STT_MODEL`-д заана.

## 2. Fine-tune (ЗӨВХӨН 12/08-ны MVP-ийн дараа)

```bash
python ml/stt/train_whisper.py \
  --base_model <baseline-д хамгийн сайн гарсан загвар> \
  --extra_dir interview_data/train --extra_repeat 3 \
  --eval_dir interview_data/dev \
  --output_dir /content/drive/MyDrive/whisper-mn-interview \
  --lora --batch 4 --grad_accum 4 --lr 1e-5
```

- Багшийн зөвлөснөөр: LoRA + fp16, lr 1e-5, Colab T4 (16GB) дээр batch 4, 500 алхам тутам Drive руу checkpoint.
- Kaggle долоо хоногт 30 цаг үнэгүй GPU өгдөг.
- LoRA-д ихэвчлэн 1e-4 орчим lr хэрэглэдэг. 1e-5 нь тогтвортой ч удаан сурч магадгүй. Цаг байвал хоёуланг нь туршиж харьцуул.

## 3. Өгөгдлийн хуваалт (ХҮНЭЭР)
```
interview_data/
  train/  metadata.csv + wavs/   # 12–14 хүн
  dev/    metadata.csv + wavs/   # 3 хүн
  test/   metadata.csv + wavs/   # 3 хүн — зөвхөн эцсийн хэмжилтэд, сургалтад ХЭЗЭЭ Ч оруулахгүй
```
`metadata.csv`-ийн мөр бүр: `wavs/P07_Q03.wav|Транскрипт.`
