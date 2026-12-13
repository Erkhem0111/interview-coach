# API

Үндсэн хаяг: `http://localhost:8000`. Интерактив баримт: `/docs`.
`USE_MOCKS=true` үед бүх endpoint хуурамч өгөгдөл буцаана.

**Видео сервер рүү явахгүй.** Биеийн хэлэмжийг browser дотор MediaPipe тооцоод зөвхөн тоог `body_language` талбараар илгээнэ.

| Endpoint | Оролт | Гаралт |
| --- | --- | --- |
| `GET /health` | — | `{"status", "mocks", "stt_model", "tts_backend", "llm_model"}` |
| `GET /questions?category=&n=5` | — | `[{"id", "category", "text"}]` |
| `POST /tts` | JSON `{"text": "..."}` | `audio/wav` (`TTS_BACKEND=none` үед 503) |
| `POST /stt` | form-data `file` (аудио) | `{"stt": {...}, "speech": {...}}` |
| `POST /evaluate` | JSON `{"question", "answer"}` | STAR үнэлгээ |
| `POST /answer` | form-data `question`, `file` (аудио), `body_language` (JSON, заавал биш) | Бүгдийг нэг дор |

## `POST /answer` хариу

```json
{
  "question": "Хугацаа давчуу байхад ажлаа амжуулж байсан жишээ хэлнэ үү.",
  "stt": { "text": "Өнгөрсөн жил ...", "chunks": [], "model": "Blgn94/whisper-small-mn-v3" },
  "speech": {
    "duration_s": 41.0, "speech_s": 34.5, "speech_ratio_pct": 84.1, "word_count": 68, "words_per_minute": 118.3,
    "syllable_count": 140, "syllables_per_second": 4.06, "pace_status": "slow",
    "pauses": 4, "long_pauses": 1, "pauses_250ms": 9, "mean_pause_s": 0.62, "longest_pause_s": 2.4,
    "filler_words": {"тэгээд": 3}, "vad": "silero"
  },
  "evaluation": {
    "star": {
      "situation": {"score": 2, "comment": "..."},
      "task":      {"score": 1, "comment": "..."},
      "action":    {"score": 2, "comment": "..."},
      "result":    {"score": 0, "comment": "..."}
    },
    "total": 5, "max_total": 8,
    "improvement": "Үр дүнг тоогоор хэлээрэй.",
    "summary": "..."
  },
  "body_language": {
    "frames": 210, "face_visible_pct": 98.1, "eye_contact_pct": 72.4, "head_movement_deg": 5.3
  }
}
```

`eye_contact_pct` = камер руу харсан кадр / (бүх кадр − нүд аньсан кадр). Дүрэм, босгыг `docs/gaze_protocol.md`-ээс үзнэ үү.

- STAR хэсэг бүр 0 (байхгүй) / 1 (дутуу) / 2 (тодорхой). Gemini Structured Outputs (JSON Schema)-оор гаргана.
- LLM ажиллахгүй үед `evaluation` = `{"error": "..."}`. Бусад хэсэг нь буцсаар байна.
- `speech.vad`: `silero` эсвэл `energy` (Silero суугаагүй үед нөөц арга).
- Гацалтыг ("аа", "ээ") текстээс тоолохгүй: Whisper тэдгээрийг транскриптээс хасдаг.

`pace_status`: `slow` | `typical` | `fast` | `insufficient`. Монгол ярианы жишигтэй (5.36 ± 0.88 үе/сек) харьцуулсан,
"сайн/муу" гэсэн дүгнэлт биш. `pauses` нь 1 секундээс урт, `pauses_250ms` нь 250 мс-ээс урт чимээгүй завсар.
Босгуудын эх сурвалж: `backend/app/services/speech_metrics.py` дахь тайлбар.

## Бүртгэл, түүх, CV (өгөгдлийн сан)

Өгөгдлийн сан: анхдагчаар `backend/interview_coach.db` (SQLite, git-д орохгүй). `DATABASE_URL`-ээр солино.
Нууц үг scrypt-ээр хэшлэгдэнэ. Token нь JWT (`Authorization: Bearer <token>`), түлхүүр нь `JWT_SECRET` эсвэл `backend/.jwt_secret`.
Бичлэг, нүүрний зураг хадгалагдахгүй. Зөвхөн текст, оноо, ярианы хэмжүүр, биеийн хэлэмжийн хураангуй.

| Endpoint | Тайлбар |
| --- | --- |
| `POST /auth/signup` | `{name, email, password(≥8), profession, status}` → `{token, user, settings}`. И-мэйл бүртгэлтэй бол 409 |
| `POST /auth/login` | `{email, password}` → `{token, user, settings}`. Буруу бол 401 |
| `GET /me` | Нэвтэрсэн хэрэглэгч + тохиргоо |
| `PUT /me` | Профайл: `{name, profession, status, bio?, study?, avatar?}` |
| `PUT /me/settings` | Тохиргоо: `{interviewLanguage, duration, level, captions, notifications, reminders, defaultMic, defaultCamera}` |
| `PUT /me/password` | `{current, new}` → 204 |
| `DELETE /me` | Бүртгэл болон түүхийг бүгдийг устгана → 204 |
| `GET /sessions` | Өөрийн ярилцлагууд (шинэ нь түрүүнд) |
| `POST /sessions` | Хадгалах. Ижил `id` дахин илгээвэл шинэчилнэ. Өөр хэрэглэгчийн id бол 409 |
| `GET /sessions/{id}` · `DELETE /sessions/{id}` | Зөвхөн өөрийнхөө. Бусдынх 404 |
| `POST /cv/analyze` | `multipart file` (pdf/docx/txt, ≤5MB) → `{name, size, skills, education, projects, experience}`. Файлыг хадгалахгүй. Mock горимд хуурамч хариу |

`/stt`, `/tts`, `/evaluate`, `/answer`, `/questions` нэвтрэлт шаардахгүй (одоогоор).
