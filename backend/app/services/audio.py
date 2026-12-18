"""Аудио хөрвүүлэлт. Браузерын webm/ogg/mp4 бичлэгийг 16 kHz моно wav болгоно (ffmpeg хэрэгтэй)."""

import os
import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

SAMPLE_RATE = 16_000
FFMPEG_TIMEOUT_S = 120  # эвдэрсэн файл дээр ffmpeg гацвал хүсэлтийг тэр чигт нь барихгүй


def to_wav16k(src: str | Path) -> Path:
    """Ямар ч аудио/видео файлыг 16 kHz моно wav болгож, түр файлын замыг буцаана."""
    if shutil.which("ffmpeg") is None:
        raise RuntimeError("ffmpeg олдсонгүй. README-ийн дагуу ffmpeg суулгана уу.")
    fd, name = tempfile.mkstemp(suffix=".wav")
    os.close(fd)  # Windows: fd нээлттэй бол ffmpeg бичих, дараа нь unlink() хийх боломжгүй
    dst = Path(name)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-vn", "-ac", "1", "-ar", str(SAMPLE_RATE), str(dst)]
    try:
        subprocess.run(cmd, check=True, capture_output=True, timeout=FFMPEG_TIMEOUT_S)
    except subprocess.TimeoutExpired as e:
        Path(dst).unlink(missing_ok=True)
        raise RuntimeError("Бичлэгийг хөрвүүлэхэд хэт удаж байна. Дахин оролдоно уу.") from e
    except subprocess.CalledProcessError as e:
        Path(dst).unlink(missing_ok=True)
        raise RuntimeError("Бичлэг хоосон эсвэл хэт богино байна. Дахин ярьж үзнэ үү.") from e
    return dst


def load_wav(path: str | Path) -> tuple[np.ndarray, int]:
    audio, sr = sf.read(str(path), dtype="float32", always_2d=False)
    if audio.ndim > 1:
        audio = audio.mean(axis=1)
    return audio, sr
