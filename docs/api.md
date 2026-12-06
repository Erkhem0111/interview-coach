# API

Үндсэн хаяг: `http://localhost:8000`. Интерактив баримт: `/docs`.
`USE_MOCKS=true` үед бүх endpoint хуурамч өгөгдөл буцаана.

| Endpoint | Оролт | Гаралт |
| --- | --- | --- |
| `GET /health` | — | `{"status": "ok", "mocks": bool}` |
| `GET /questions?category=&n=5` | — | `[{"id", "category", "text"}]` |
| `POST /tts` | JSON `{"text": "..."}` | `audio/wav` |
| `POST /stt` | form-data `file` (аудио/видео) | `{"stt": {...}, "speech": {...}}` |
| `POST /evaluate` | JSON `{"question", "answer"}` | Үнэлгээ (доор) |
| `POST /analyze-video` | form-data `file` | Биеийн хэлэмж (доор) |
| `POST /answer` | form-data `question`, `file` (дуутай видео) | Бүгдийг нэг дор |

## `POST /answer` хариу

```json
{
  "question": "Өөрийгөө товч танилцуулна уу.",
  "stt": { "text": "Сайн байна уу. Би ...", "chunks": [{"text": "...", "start": 0.0, "end": 1.2}], "model": "Blgn94/whisper-small-mn-v3" },
  "speech": {
    "duration_s": 42.3, "speech_s": 35.1, "words_per_minute": 118.0,
    "long_pauses": 1, "longest_pause_s": 2.4,
    "hesitations": 3, "filler_words": {"тэгээд": 4}, "word_count": 69
  },
  "evaluation": {
    "scores": {"relevance": 4, "structure": 3, "specificity": 2, "clarity": 4},
    "overall": 3,
    "strengths": ["..."], "improvements": ["..."], "summary": "..."
  },
  "body_language": {
    "frames": 84, "face_visible_pct": 98.3, "eye_contact_pct": 71.7,
    "smile_pct": 15.0, "head_movement_deg": 6.2
  }
}
```

LLM ажиллахгүй үед `evaluation` = `{"error": "..."}`. Бусад хэсэг нь буцсаар байна.
Загвар эсвэл ffmpeg олдохгүй бол `503` + `detail` дотор шалтгааныг монголоор бичнэ.
