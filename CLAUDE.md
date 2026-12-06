# Төслийн товч (Claude Code-д зориулсан)

Ярилцлагын AI дасгалжуулагч: монгол хэлээр ярилцлагын дадлага хийлгэдэг вэб апп. 5 хүний оюутны баг, AI Changemakers капстоун, 14 хоног.

## Бүтэц
- `backend/` — FastAPI. Бүх endpoint `app/routers/api.py`-д, логик `app/services/`-д. Тохиргоо `app/config.py` (.env).
- `frontend/` — Next.js 16 (App Router, Tailwind). Next.js-ийн шинэ хувилбар: код бичихээс өмнө `frontend/node_modules/next/dist/docs/`-ийг уншина.
- `ml/` — сургалтын скриптүүд (Colab дээр ажиллана), `scripts/` — WER/CER үнэлгээ.

## Зарчим
- `USE_MOCKS=true` горим үргэлж ажиллах ёстой (frontend болон тест үүнээс хамаарна). Шинэ endpoint нэмбэл mock хариуг нь бас нэмнэ.
- Загварыг солихдоо кодыг биш `.env`-ийг өөрчилнө.
- Бичлэг, нүүрний зураг, загварын жинг git-д оруулахгүй.
- Хүний зан чанар, сэтгэл хөдлөлийг дүгнэдэг функц нэмэхгүй. Зөвхөн засаж болох зан үйл (харц, хурд, гацалт).
- Хэрэглэгчид харагдах бүх текст монголоор.
- Өөрчлөлт бүрийн дараа: `cd backend && pytest`, `cd frontend && npm run lint && npm run build`.

## Мэдэгдэж буй зүйлс
- F5-TTS-ийн үндсэн vocab.txt-д ө, ү, Ө, Ү байхгүй. TTS inference-д сургалтын vocab-ыг (`TTS_VOCAB`) заавал заана.
- Fine-tune хийсэн Whisper-т үгийн timestamp ажиллахгүй байж болно. `stt_service` өгүүлбэрийн timestamp руу шилждэг.
- `video_service._is_eye_contact` одоогоор дүрэмд суурилсан. Босго утгууд таамаг бөгөөд `ml/vision/train_classifier.py`-ийн загвараар солигдоно.
