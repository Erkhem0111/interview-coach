"""Ярианы хэмжүүр: ярианы хурд (үе/сек, WPM), завсарлагын тоо ба урт.

Багшийн зааврын дагуу:
- Whisper "аа", "ээ", "мм" зэрэг гацалтыг транскриптээс өөрөө хасдаг. Тиймээс гацалтыг текстээс тоолохгүй.
- Завсарлагыг Silero VAD-аар (дуу тасарсан хэсгүүдээс) хэмжинэ. Silero суугаагүй үед энергид суурилсан энгийн VAD руу шилжинэ.
- WPM = нийт үгийн тоо / цэвэр ярьсан минут.
"""

import re

import numpy as np

from app.services.locks import stt_lock

# Whisper хасдаггүй, гэхдээ хэт олон давтагдвал анхааруулах үгс
FILLER_WORDS = ("тэгээд", "нөгөө", "ер нь", "яахав")
_WORD_RE = re.compile(r"[^\W\d_]+", re.UNICODE)
_SYLLABLE_RE = re.compile(r"[аэиоөуүеёюяы]+")
_SILERO = None

# Монгол ярианы хурдны жишиг: Dashdorj нар (2023), Theory and Practice in Language Studies 13(4).
# Халх аялгууны чөлөөт ярианы корпус (60 яригч, 9.2 цаг, 22,381 үг): дундаж 5.36 үе/сек, SD 0.88.
# Англи хэлний "үг/мин"-ийн хэм хэмжээ монгол хэлэнд таарахгүй (дундаж ~2 үе/үг тул ~155 үг/мин нь ердийн хурд).
MN_SYLLABLES_PER_SEC_MEAN = 5.36
MN_SYLLABLES_PER_SEC_SD = 0.88
# Чимээгүй завсарлагын доод босго: fluency судалгаанд ердийн 250 мс (100–1000 мс хооронд янз бүр).
MIN_PAUSE_S = 0.25


def count_words(text: str) -> int:
    return len(_WORD_RE.findall(text))


def count_fillers(text: str) -> dict[str, int]:
    norm = re.sub(r"\s+", " ", text.lower()).strip()
    if not norm:
        return {}
    out: dict[str, int] = {}
    for phrase in FILLER_WORDS:
        pattern = rf"(?<![^\W\d_]){re.escape(phrase)}(?![^\W\d_])"
        n = len(re.findall(pattern, norm, flags=re.UNICODE))
        if n:
            out[phrase] = n
    return out


def _silero_model(loader):
    global _SILERO
    if _SILERO is None:
        _SILERO = loader()
    return _SILERO


def _silero_segments(audio: np.ndarray, sr: int) -> list[tuple[float, float]] | None:
    if sr not in (8000, 16000) or audio.size == 0:
        return None
    try:
        import torch
        from silero_vad import get_speech_timestamps, load_silero_vad
    except ImportError:
        return None

    wav = np.asarray(audio, dtype=np.float32).squeeze()
    if wav.ndim != 1 or wav.size == 0:
        return None

    with stt_lock:  # Silero-ийн JIT загвар дотроо төлөвтэй тул нэгэн зэрэг ашиглавал эвдэрнэ
        model = _silero_model(load_silero_vad)
        ts = get_speech_timestamps(torch.from_numpy(wav), model, sampling_rate=sr, return_seconds=True)
    return [(float(t["start"]), float(t["end"])) for t in ts]


def energy_segments(
    audio: np.ndarray,
    sr: int,
    frame_ms: int = 30,
    threshold_db: float = -40.0,
) -> list[tuple[float, float]]:
    """Нөөц VAD: энергийн босгоор ярьсан хэсгүүдийг (эхлэл, төгсгөл секундээр) олно."""
    if sr <= 0 or audio.size == 0:
        return []
    wav = np.asarray(audio, dtype=np.float32).squeeze()
    frame = int(sr * frame_ms / 1000)
    if frame <= 0 or wav.size < frame:
        return []

    n = wav.size // frame
    frames = wav[: n * frame].reshape(n, frame)
    rms = np.sqrt((frames**2).mean(axis=1) + 1e-12)
    peak = float(np.max(rms))
    if peak < 1e-4:
        return []

    voiced = 20 * np.log10(rms / peak) > threshold_db

    segs: list[tuple[float, float]] = []
    start: int | None = None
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
    return [(round(s, 3), round(e, 3)) for s, e in merged if e - s >= 0.1]


def count_syllables(text: str) -> int:
    """Монгол үгийн үе: эгшгийн бүлэг бүр 1 үе (урт эгшиг "аа", "уу" нь 1 үе). Ойролцоо тооцоо."""
    return len(_SYLLABLE_RE.findall(text.lower()))


def classify_pace(syllables_per_second: float, speech_s: float) -> str:
    """Ярианы хурдыг монгол ярианы жишигтэй харьцуулна. "Сайн/муу" гэж дүгнэхгүй, зөвхөн ердийн хүрээнээс зөрөөг хэлнэ."""
    if speech_s <= 1 or syllables_per_second <= 0:
        return "insufficient"
    if syllables_per_second < MN_SYLLABLES_PER_SEC_MEAN - MN_SYLLABLES_PER_SEC_SD:
        return "slow"
    if syllables_per_second > MN_SYLLABLES_PER_SEC_MEAN + MN_SYLLABLES_PER_SEC_SD:
        return "fast"
    return "typical"


def compute(
    audio: np.ndarray,
    sr: int,
    transcript: str,
    pause_s: float = 1.0,
    long_pause_s: float = 2.0,
) -> dict:
    segs = _silero_segments(audio, sr)
    vad = "silero"
    if segs is None:
        segs, vad = energy_segments(audio, sr), "energy"

    duration_s = round(len(audio) / sr, 2) if sr and len(audio) else 0.0
    speech_s = round(sum(max(0.0, e - s) for s, e in segs), 2)
    gaps = [max(0.0, segs[i + 1][0] - segs[i][1]) for i in range(len(segs) - 1)]
    pauses = [g for g in gaps if g >= pause_s]
    short_pauses = [g for g in gaps if g >= MIN_PAUSE_S]  # fluency судалгааны ердийн доод босго (250 мс)
    words = count_words(transcript)
    syllables = count_syllables(transcript)
    wpm = round(words / (speech_s / 60), 1) if speech_s > 1 else 0.0
    sps = round(syllables / speech_s, 2) if speech_s > 1 else 0.0
    speech_ratio = round((speech_s / duration_s) * 100, 1) if duration_s > 0 else 0.0

    return {
        "duration_s": duration_s,
        "speech_s": speech_s,
        "speech_ratio_pct": speech_ratio,
        "word_count": words,
        "words_per_minute": wpm,
        "syllable_count": syllables,
        "syllables_per_second": sps,
        "pace_status": classify_pace(sps, speech_s),
        "pauses": len(pauses),
        "long_pauses": sum(1 for g in pauses if g >= long_pause_s),
        "pauses_250ms": len(short_pauses),
        "mean_pause_s": round(sum(short_pauses) / len(short_pauses), 2) if short_pauses else 0.0,
        "longest_pause_s": round(max(gaps), 2) if gaps else 0.0,
        "filler_words": count_fillers(transcript),
        "vad": vad,
    }