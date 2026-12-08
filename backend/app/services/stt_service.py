"""STT: монгол яриаг бичвэр болгоно.

Эхлэх загвар: Blgn94/whisper-small-mn-v3 (Hugging Face).
Гишүүн 2 өөрийн fine-tune хийсэн загварыг .env-ийн STT_MODEL-д заахад л хангалттай.
"""

from functools import lru_cache

from app.config import settings
from app.services.locks import stt_lock


@lru_cache(maxsize=1)
def _pipeline():
    import torch
    from transformers import pipeline

    device = 0 if torch.cuda.is_available() else -1
    pipe = pipeline("automatic-speech-recognition", model=settings.stt_model, device=device)
    # transformers 5.x: generation_config.eos_token_id жагсаалт ([50257]) байвал Whisper-ийн
    # timestamp processor "slice indices must be integers" гээд унадаг. Нэг тоо болгоно.
    eos = pipe.model.generation_config.eos_token_id
    if isinstance(eos, (list, tuple)) and len(eos) == 1:
        pipe.model.generation_config.eos_token_id = eos[0]
    return pipe


def transcribe(wav_path: str) -> dict:
    """Буцаах: {"text": str, "chunks": [{"text", "start", "end"}], "model": str}"""
    if settings.use_mocks:
        return {
            "text": "Сайн байна уу. Би өмнөх ажил дээрээ ааа гурван хүний багийг удирдаж байсан.",
            "chunks": [],
            "model": "mock",
        }

    gen = {"language": "mongolian", "task": "transcribe"}
    with stt_lock:  # нэг Whisper загварыг нэг дор нэг л хүсэлт ашиглана (services/locks.py)
        pipe = _pipeline()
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
