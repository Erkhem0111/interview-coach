# Ярилцлагын AI дасгалжуулагч

Монгол хэл дээр ярилцлагын дадлага хийлгэдэг AI. Асуултыг дуугаар асууж (TTS), хариултыг сонсож (STT),
ярианы хурд, завсарлагыг хэмжиж (Silero VAD), камераар харцыг browser дотор шинжилж (MediaPipe),
агуулгыг STAR шалгуураар Gemini-ээр үнэлнэ.

AI Changemakers капстоун · Team 23 · 2026

## Хуваарь (багшийн санал)

| Огноо | Зорилт |
| --- | --- |
| **12/08 · Checkpoint 2** | Бэлэн загваруудаар бүтэн ажилладаг MVP: бэлэн Whisper-mn + mms-tts-mon + browser MediaPipe + Gemini STAR JSON |
| 12/09–12/16 | Гол ML хэсэг: **STT**. Өөрсдийн ярилцлагын бичлэг дээр baseline → (боломжтой бол) LoRA fine-tune |
| **12/17 · Checkpoint 3** | Танилцуулга (ppt) + демо бичлэг |

## Бүтэц

```
backend/     FastAPI — /questions /tts /stt /evaluate /answer
frontend/    Next.js — дадлагын дэлгэц + browser MediaPipe (видео серверт явахгүй)
ml/stt/      STT baseline, fine-tune (гол ML хэсэг)
ml/tts/      F5-TTS туршилт (MVP-д БИШ)
scripts/     WER/CER үнэлгээ, харцын дүрмийн босго тааруулах
docs/        API тайлбар, бичлэгийн журам
data/        Бичлэг, шошго — GitHub-т ОРОХГҮЙ (.gitignore)
```

## Хурдан эхлэх (хуурамч горим, 5 минут)

Шаардлага: Python 3.11+, Node 20+, [ffmpeg](https://ffmpeg.org/download.html).

```bash
# 1) Backend
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # USE_MOCKS=true хэвээр
uvicorn app.main:app --reload --port 8000             # http://localhost:8000/docs

# 2) Frontend (өөр терминалд)
cd frontend
cp .env.example .env.local
npm install
npm run dev                                           # http://localhost:3000
```

## Жинхэнэ загвартай ажиллуулах

```bash
cd backend
pip install -r requirements-ml.txt     # torch, transformers, silero-vad
# .env:
#   USE_MOCKS=false
#   GEMINI_API_KEY=...                 # https://aistudio.google.com/apikey
#   STT_MODEL=Blgn94/whisper-small-mn-v3
#   TTS_BACKEND=mms
uvicorn app.main:app --port 8000
```

Анхны хүсэлтэд Whisper, MMS загварууд Hugging Face-ээс татагдана (хэдэн минут).
Загвар солих: `.env`-ийн `STT_MODEL`, `TTS_BACKEND`-ийг өөрчлөхөд л хангалттай.

## Тест

```bash
cd backend && pytest
cd frontend && npm run lint && npm run build
```

## Хэн юу хариуцах

| Хүн | Branch | Хавтас / файл |
| --- | --- | --- |
| Ахлагч | `feat/backend` | `backend/`, нэгтгэл, `ml/tts/` (туршилт) |
| Гишүүн 2 | `feat/stt` | `ml/stt/`, `backend/app/services/stt_service.py` |
| Гишүүн 3 | `feat/body` | `frontend/src/lib/bodyLanguage.ts` (босго тааруулах: `/lab/gaze`, `scripts/tune_gaze.py`, [docs/gaze_protocol.md](docs/gaze_protocol.md)) |
| Гишүүн 4 | `feat/llm` | `backend/app/services/llm_service.py`, `backend/app/data/questions.json` (eddcv-ээс 30–50 асуулт) |
| Гишүүн 5 | `feat/frontend` | `frontend/`, `backend/app/services/speech_metrics.py` |

## Git дүрэм

- `main` руу шууд push хийхгүй: өөрийн branch → Pull Request → нэг хүн шалгана → Merge.
- Өдөр бүр `git checkout main && git pull`, дараа нь өөрийн branch-аа `git merge main`.
- `.env` (Gemini key), бичлэг, загварын жинг (`.pt`, `.safetensors`) **хэзээ ч** commit хийхгүй.
