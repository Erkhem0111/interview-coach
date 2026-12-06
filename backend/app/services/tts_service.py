"""TTS: асуултыг монгол хоолойгоор уншина (F5-TTS).

.env-д заах:
  TTS_CKPT      — fine-tune хийсэн checkpoint (model_last.pt)
  TTS_VOCAB     — сургалтад ашигласан vocab.txt (ө, ү нэмсэн!). Хоосон бол үндсэн толь ашиглагдана.
  TTS_REF_AUDIO — дуурайх хоолойн 5–10 секундын жишээ wav
  TTS_REF_TEXT  — тэр жишээ бичлэгт яг юу гэж хэлснийг
"""

import io
import math
import struct
import tempfile
from functools import lru_cache
from pathlib import Path

from app.config import settings


@lru_cache(maxsize=1)
def _model():
    from f5_tts.api import F5TTS

    return F5TTS(model=settings.tts_model, ckpt_file=settings.tts_ckpt, vocab_file=settings.tts_vocab)


def _mock_wav(seconds: float = 1.0, sr: int = 16_000) -> bytes:
    """Хуурамч горимд 440 Гц-ийн богино дуу буцаана."""
    n = int(seconds * sr)
    frames = b"".join(struct.pack("<h", int(8000 * math.sin(2 * math.pi * 440 * i / sr))) for i in range(n))
    buf = io.BytesIO()
    buf.write(b"RIFF" + struct.pack("<I", 36 + len(frames)) + b"WAVE")
    buf.write(b"fmt " + struct.pack("<IHHIIHH", 16, 1, 1, sr, sr * 2, 2, 16))
    buf.write(b"data" + struct.pack("<I", len(frames)) + frames)
    return buf.getvalue()


def synthesize(text: str) -> bytes:
    """Бичвэрээс wav байт үүсгэнэ."""
    if settings.use_mocks:
        return _mock_wav()

    if not settings.tts_ref_audio or not Path(settings.tts_ref_audio).exists():
        raise RuntimeError("TTS_REF_AUDIO тохируулаагүй эсвэл файл олдсонгүй.")

    out = Path(tempfile.mkstemp(suffix=".wav")[1])
    _model().infer(
        ref_file=settings.tts_ref_audio,
        ref_text=settings.tts_ref_text,
        gen_text=text,
        file_wave=str(out),
        seed=42,  # нэг асуултыг үргэлж ижил хоолойгоор уншина
    )
    data = out.read_bytes()
    out.unlink(missing_ok=True)
    return data
