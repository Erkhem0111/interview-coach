"""Ярианы хэмжүүр: ярианы хурд (WPM), завсарлагын тоо ба урт.

Багшийн зааврын дагуу:
- Whisper "аа", "ээ", "мм" зэрэг гацалтыг транскриптээс өөрөө хасдаг. Тиймээс гацалтыг текстээс тоолохгүй.
- Завсарлагыг Silero VAD-аар (дуу тасарсан хэсгүүдээс) хэмжинэ. Silero суугаагүй үед энергид суурилсан энгийн VAD руу шилжинэ.
- WPM = нийт үгийн тоо / цэвэр ярьсан минут.
"""

import re

import numpy as np

# Whisper хасдаггүй, гэхдээ хэт олон давтагдвал анхааруулах үгс
FILLER_WORDS = ("тэгээд", "нөгөө", "ер нь", "яахав")
_WORD_RE = re.compile(r"[\wөүёӨҮЁ]+", re.UNICODE)


def count_words(text: str) -> int:
    return len(_WORD_RE.findall(text))


def count_fillers(text: str) -> dict[str, int]:
    norm = text.lower()
    out = {}
    for phrase in FILLER_WORDS:
        n = len(re.findall(rf"(?<![\wөүё]){re.escape(phrase)}(?![\wөүё])", norm))
        if n:
            out[phrase] = n
    return out


def _silero_segments(audio: np.ndarray, sr: int) -> list[tuple[float, float]] | None:
    try:
        import torch
        from silero_vad import get_speech_timestamps, load_silero_vad
    except ImportError:
        return None
    model = _silero_model(load_silero_vad)
    ts = get_speech_timestamps(torch.from_numpy(audio), model, sampling_rate=sr, return_seconds=True)
    return [(float(t["start"]), float(t["end"])) for t in ts]


_SILERO = None


def _silero_model(loader):
    global _SILERO
    if _SILERO is None:
        _SILERO = loader()
    return _SILERO


def energy_segments(audio: np.ndarray, sr: int, frame_ms: int = 30, threshold_db: float = -40.0) -> list[tuple[float, float]]:
    """Нөөц VAD: энергийн босгоор ярьсан хэсгүүдийг (эхлэл, төгсгөл секундээр) олно."""
    frame = int(sr * frame_ms / 1000)
    if len(audio) < frame:
        return []
    n = len(audio) // frame
    frames = audio[: n * frame].reshape(n, frame)
    rms = np.sqrt((frames**2).mean(axis=1) + 1e-12)
    voiced = 20 * np.log10(rms / (np.max(rms) + 1e-12)) > threshold_db

    segs: list[tuple[float, float]] = []
    start = None
    for i, v in enumerate(voiced):
        if v and start is None:
            start = i
        elif not v and start is not None:
            segs.append((start * frame_ms / 1000, i * frame_ms / 1000))
            start = None
    if start is not None:
        segs.append((start * frame_ms / 1000, n * frame_ms / 1000))

    merged: list[tuple[float, float]] = []
    for s, e in segs:  # 300 мс-ээс богино завсарыг (амьсгаа) нэгтгэнэ
        if merged and s - merged[-1][1] < 0.3:
            merged[-1] = (merged[-1][0], e)
        else:
            merged.append((s, e))
    return [(s, e) for s, e in merged if e - s >= 0.1]


def compute(audio: np.ndarray, sr: int, transcript: str, pause_s: float = 1.0, long_pause_s: float = 2.0) -> dict:
    segs = _silero_segments(audio, sr)
    vad = "silero"
    if segs is None:
        segs, vad = energy_segments(audio, sr), "energy"

    speech_s = sum(e - s for s, e in segs)
    gaps = [segs[i + 1][0] - segs[i][1] for i in range(len(segs) - 1)]
    pauses = [g for g in gaps if g >= pause_s]
    words = count_words(transcript)
    return {
        "duration_s": round(len(audio) / sr, 2) if sr else 0.0,
        "speech_s": round(speech_s, 2),
        "word_count": words,
        "words_per_minute": round(words / (speech_s / 60), 1) if speech_s > 1 else 0.0,
        "pauses": len(pauses),
        "long_pauses": sum(1 for g in pauses if g >= long_pause_s),
        "longest_pause_s": round(max(gaps), 2) if gaps else 0.0,
        "filler_words": count_fillers(transcript),
        "vad": vad,
    }
