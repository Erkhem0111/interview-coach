"""STT: монгол яриаг бичвэр болгоно.

Эхлэх загвар: Blgn94/whisper-small-mn-v3 (Hugging Face).
Гишүүн 2 өөрийн fine-tune хийсэн загварыг .env-ийн STT_MODEL-д заахад л хангалттай.
"""

from functools import lru_cache

from app.config import settings


@lru_cache(maxsize=1)
def _pipeline():
    import torch
    from transformers import pipeline

    device = 0 if torch.cuda.is_available() else -1
    return pipeline("automatic-speech-recognition", model=settings.stt_model, device=device)


def transcribe(wav_path: str) -> dict:
    """Буцаах: {"text": str, "chunks": [{"text", "start", "end"}], "model": str}"""
    if settings.use_mocks:
        return {
            "text": "Сайн байна уу. Би өмнөх ажил дээрээ ааа гурван хүний багийг удирдаж байсан.",
            "chunks": [],
            "model": "mock",
        }

    pipe = _pipeline()
    gen = {"language": "mongolian", "task": "transcribe"}
    try:
        # Үг бүрийн цаг. Fine-tune хийсэн загварт alignment heads байхгүй бол алдаа өгч болно.
        out = pipe(wav_path, return_timestamps="word", chunk_length_s=30, generate_kwargs=gen)
    except Exception:
        out = pipe(wav_path, return_timestamps=True, chunk_length_s=30, generate_kwargs=gen)

    chunks = []
    for c in out.get("chunks", []) or []:
        start, end = (c.get("timestamp") or (None, None))
        chunks.append({"text": c.get("text", "").strip(), "start": start, "end": end})
    return {"text": out["text"].strip(), "chunks": chunks, "model": settings.stt_model}
