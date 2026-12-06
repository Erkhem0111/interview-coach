"""Аудио хөрвүүлэлт. Браузерын webm/ogg/mp4 бичлэгийг 16 kHz моно wav болгоно (ffmpeg хэрэгтэй)."""

import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

SAMPLE_RATE = 16_000


def to_wav16k(src: str | Path) -> Path:
    """Ямар ч аудио/видео файлыг 16 kHz моно wav болгож, түр файлын замыг буцаана."""
    if shutil.which("ffmpeg") is None:
        raise RuntimeError("ffmpeg олдсонгүй. README-ийн дагуу ffmpeg суулгана уу.")
    dst = Path(tempfile.mkstemp(suffix=".wav")[1])
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-vn", "-ac", "1", "-ar", str(SAMPLE_RATE), str(dst)]
    subprocess.run(cmd, check=True)
    return dst


def load_wav(path: str | Path) -> tuple[np.ndarray, int]:
    audio, sr = sf.read(str(path), dtype="float32", always_2d=False)
    if audio.ndim > 1:
        audio = audio.mean(axis=1)
    return audio, sr
