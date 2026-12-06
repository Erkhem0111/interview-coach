# Ярилцлагын AI дасгалжуулагч

Монгол хэл дээр ярилцлагын дадлага хийлгэдэг AI. Асуултыг дуугаар асууж (TTS), хариултыг сонсож (STT),
камераар биеийн хэлэмжийг ажиглаад (MediaPipe + ангилагч), агуулгыг LLM-ээр үнэлж зөвлөгөө өгнө.

AI Changemakers капстоун төсөл · 2026

## Бүтэц

```
backend/     FastAPI — /questions /tts /stt /evaluate /analyze-video /answer
frontend/    Next.js — дадлагын дэлгэц
ml/stt/      Whisper fine-tune (Гишүүн 2)
ml/tts/      F5-TTS fine-tune (Ахлагч)
ml/vision/   Биеийн хэлэмжийн ангилагч (Гишүүн 3)
scripts/     WER/CER үнэлгээ, загвар татах
docs/        API тайлбар, бичлэгийн журам
data/        Бичлэг, шошго — GitHub-т ОРОХГҮЙ (.gitignore)
```

## Хурдан эхлэх (загваргүй, хуурамч горим)

Шаардлага: Python 3.11+, Node 20+, [ffmpeg](https://ffmpeg.org/download.html).

```bash
# 1) Backend
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # USE_MOCKS=true хэвээр
uvicorn app.main:app --reload --port 8000
# шалгах: http://localhost:8000/docs

# 2) Frontend (өөр терминалд)
cd frontend
cp .env.example .env.local
npm install
npm run dev
# http://localhost:3000
```

Хуурамч горимд бүх endpoint хуурамч өгөгдөл буцаана. Frontend-ийг загвар бэлэн болохыг хүлээлгүй хөгжүүлж болно.

## Жинхэнэ загвартай ажиллуулах

```bash
cd backend
pip install -r requirements-ml.txt
bash ../scripts/download_models.sh          # MediaPipe загварууд → backend/models/
ollama pull gemma3                           # LLM
# .env-д USE_MOCKS=false болгоод TTS_CKPT, TTS_VOCAB, TTS_REF_AUDIO, TTS_REF_TEXT-ийг бөглөнө
uvicorn app.main:app --port 8000
```

Загварыг солих: `.env`-д `STT_MODEL`, `TTS_CKPT`-ийг өөрсдийн сургасан загвар руу заахад л хангалттай. Код өөрчлөх шаардлагагүй.

## Тест

```bash
cd backend && pytest        # хуурамч горимд бүх endpoint + ярианы хэмжүүр + видеоны тооцоо
```

## Хэн юу хариуцах

| Хүн | Хавтас |
| --- | --- |
| Ахлагч | `ml/tts/`, `backend/` |
| Гишүүн 2 | `ml/stt/`, `backend/app/services/stt_service.py` |
| Гишүүн 3 | `ml/vision/`, `backend/app/services/video_service.py` |
| Гишүүн 4 | `docs/recording_protocol.md`, `backend/app/data/questions.json`, `backend/app/services/llm_service.py` |
| Гишүүн 5 | `frontend/`, `backend/app/services/speech_metrics.py` |

## Дүрэм

- `main` руу шууд push хийхгүй. Өөрийн branch → Pull Request → нэг хүн шалгана.
- Бичлэг, нүүрний зураг, загварын жинг (`.pt`, `.safetensors`) **хэзээ ч** GitHub-т оруулахгүй. Drive эсвэл Hugging Face-ийн private repo ашиглана.
- Тест хийх 5 хүний бичлэгийг сургалтад огт оруулахгүй.
