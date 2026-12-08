"""TTS: асуултыг монгол хоолойгоор уншина.

TTS_BACKEND:
  mms  — Meta-ийн бэлэн facebook/mms-tts-mon (CC BY-NC). MVP-д үүнийг ашиглана.
  f5   — өөрсдийн fine-tune хийсэн F5-TTS (зөвхөн туршилт, MVP-д биш).
  none — TTS ашиглахгүй. Frontend асуултыг зөвхөн текстээр харуулна.
"""

import io
import math
import os
import struct
import tempfile
from functools import lru_cache
from pathlib import Path

from app.config import settings
from app.services.locks import tts_lock

# mms-tts-mon-ийн толь бичигт "ө" (U+04E9) байхгүй, оронд нь "ѳ" (U+0473, fita) байдаг.
# Хөрвүүлэхгүй бол бүх "ө" үсэг алга болно.
MMS_CHAR_MAP = str.maketrans({"ө": "ѳ", "Ө": "ѳ", "«": '"', "»": '"'})


def mms_normalize(text: str) -> str:
    return text.translate(MMS_CHAR_MAP)


@lru_cache(maxsize=1)
def _mms():
    from transformers import AutoTokenizer, VitsModel

    model = VitsModel.from_pretrained(settings.mms_model)
    tok = AutoTokenizer.from_pretrained(settings.mms_model)
    return model, tok


def _mms_synthesize(text: str) -> bytes:
    import soundfile as sf
    import torch
    from transformers import set_seed

    model, tok = _mms()
    text = mms_normalize(text)
    unknown = sorted({c for c in text.lower() if c not in tok.get_vocab()})
    if unknown:
        print(f"[tts] mms толь бичигт байхгүй тэмдэгт (алгасагдана): {unknown}")
    vocab = tok.get_vocab()
    if not any(c in vocab for c in text.lower()):
        raise RuntimeError("TTS: уншуулах монгол үсэг олдсонгүй.")
    inputs = tok(text, return_tensors="pt")
    set_seed(42)  # VITS санамсаргүй — нэг асуултыг үргэлж ижил уншуулна
    with torch.no_grad():
        wav = model(**inputs).waveform[0].cpu().numpy()
    buf = io.BytesIO()
    sf.write(buf, wav, model.config.sampling_rate, format="WAV")
    return buf.getvalue()


@lru_cache(maxsize=1)
def _f5():
    from f5_tts.api import F5TTS

    return F5TTS(model="F5TTS_v1_Base", ckpt_file=settings.tts_ckpt, vocab_file=settings.tts_vocab)


def _f5_synthesize(text: str) -> bytes:
    if not settings.tts_ref_audio or not Path(settings.tts_ref_audio).exists():
        raise RuntimeError("TTS_REF_AUDIO тохируулаагүй эсвэл файл олдсонгүй.")
    fd, name = tempfile.mkstemp(suffix=".wav")
    os.close(fd)
    out = Path(name)
    _f5().infer(
        ref_file=settings.tts_ref_audio,
        ref_text=settings.tts_ref_text,
        gen_text=text,
        file_wave=str(out),
        seed=42,
    )
    data = out.read_bytes()
    out.unlink(missing_ok=True)
    return data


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
    if settings.tts_backend == "none":
        raise RuntimeError("TTS унтраалттай байна (TTS_BACKEND=none).")
    with tts_lock:  # нэг TTS загварыг нэг дор нэг л хүсэлт ашиглана (services/locks.py)
        if settings.tts_backend == "f5":
            return _f5_synthesize(text)
        return _mms_synthesize(text)
