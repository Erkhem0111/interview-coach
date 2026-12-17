# Төслийн товч (Claude Code-д зориулсан)

Ярилцлагын AI дасгалжуулагч: монгол хэлээр ярилцлагын дадлага хийлгэдэг вэб апп. 5 хүний оюутны баг, AI Changemakers капстоун.
Checkpoint 2 (12/08): бэлэн загваруудаар бүтэн MVP. Checkpoint 3 (12/17): танилцуулга + демо.

## Архитектур (багшийн зааврын дагуу)
- STT: бэлэн монгол Whisper (`STT_MODEL`). Гол ML хэсэг, MVP-ийн дараа өөрсдийн бичлэг дээр baseline → LoRA fine-tune.
- TTS: бэлэн `facebook/mms-tts-mon`. Fine-tune ХИЙХГҮЙ. Толь бичигт "ө" байхгүй, "ѳ" байгаа тул `mms_normalize` хөрвүүлнэ.
- Биеийн хэлэмж: browser дотор `@mediapipe/tasks-vision` Face Landmarker + дүрэм (`frontend/src/lib/bodyLanguage.ts`). Видео серверт ИЛГЭЭХГҮЙ. Ангилагч сургахгүй. Босгыг `/lab/gaze` + `scripts/tune_gaze.py`-аар тааруулна (`docs/gaze_protocol.md`). Дүрмийг өөрчилбөл `tune_gaze.py`-ийн `seg_percentages()`-ийг ижил болгоно.
- Ярианы хэмжүүр: Silero VAD (завсарлага) + WPM. Гацалтыг текстээс тоолохгүй (Whisper хасдаг).
- LLM: Gemini Flash + Structured Outputs, STAR (S/T/A/R тус бүр 0–2) + 1 зөвлөмж. RAG, вектор бааз ХЭРЭГГҮЙ. Асуулт `backend/app/data/questions.json`.

## Бүтэц
- `backend/` — FastAPI. Endpoint `app/routers/api.py`, логик `app/services/`, тохиргоо `app/config.py` (.env).
- `frontend/` — Next.js 16 (App Router, Tailwind). Код бичихээс өмнө `frontend/node_modules/next/dist/docs/`-ийг уншина.
- `ml/stt/`, `scripts/` — Colab дээр ажиллах сургалт, WER/CER үнэлгээ.

## Зарчим
- `USE_MOCKS=true` горим үргэлж ажиллах ёстой. Шинэ endpoint нэмбэл mock хариуг нь бас нэмнэ.
- Загвар солихдоо кодыг биш `.env`-ийг өөрчилнө.
- Бичлэг, нүүрний зураг, загварын жин, `.env`-ийг git-д оруулахгүй.
- Хүний зан чанар, сэтгэл хөдлөлийг дүгнэхгүй. Зөвхөн засаж болох зан үйл (харц, хурд, завсарлага, STAR бүтэц).
- Хэрэглэгчид харагдах бүх текст монголоор.
- Өөрчлөлт бүрийн дараа: `cd backend && pytest`, `cd frontend && npm run lint && npm run build`.
