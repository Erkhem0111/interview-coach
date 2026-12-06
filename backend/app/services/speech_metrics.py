"""Ярианы хэмжүүр: хурд, урт завсарлага, гацах үг.

Энэ бол эхний энгийн хувилбар (энергид суурилсан VAD).
Гишүүн 5: дараа нь Silero VAD болон өөрсдийн гацах үг илрүүлэгчээр сайжруулна.
"""

import re

import numpy as np

# Эргэлзээний дуу: эдгээр нь бараг үргэлж гацалт байдаг
HESITATIONS = {"ааа", "аа", "эээ", "ээ", "өөө", "өө", "ммм", "мм", "хмм", "ыыы"}
# Дүүргэгч үг: энгийн үг ч байж болно, хэт олон давтагдвал анхааруулна
FILLER_WORDS = {"тэгээд", "нөгөө", "за", "ер нь", "яахав", "юу гэдэг юм"}

_WORD_RE = re.compile(r"[\wөүёӨҮЁ]+", re.UNICODE)


def _norm(text: str) -> str:
    # Транскрипт дахь [ааа] гэх мэт тэмдэглэгээг энгийн үг болгоно
    return re.sub(r"[\[\]]", " ", text.lower())


def count_fillers(text: str) -> dict:
    norm = _norm(text)
    words = _WORD_RE.findall(norm)
    hes = sum(1 for w in words if w in HESITATIONS or re.fullmatch(r"(а|э|ө|м|ы){3,}", w))
    fillers: dict[str, int] = {}
    for phrase in FILLER_WORDS:
        n = len(re.findall(rf"(?<![\wөүё]){re.escape(phrase)}(?![\wөүё])", norm))
        if n:
            fillers[phrase] = n
    return {"hesitations": hes, "filler_words": fillers, "word_count": len(words)}


def speech_segments(audio: np.ndarray, sr: int, frame_ms: int = 30, threshold_db: float = -40.0) -> list[tuple[float, float]]:
    """Энергийн босгоор ярьсан хэсгүүдийг (эхлэл, төгсгөл секундээр) олно."""
    frame = int(sr * frame_ms / 1000)
    if len(audio) < frame:
        return []
    n = len(audio) // frame
    frames = audio[: n * frame].reshape(n, frame)
    rms = np.sqrt((frames**2).mean(axis=1) + 1e-12)
    db = 20 * np.log10(rms / (np.max(rms) + 1e-12))
    voiced = db > threshold_db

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

    # 300 мс-ээс богино завсарлагыг нэгтгэнэ (үг хоорондын амьсгаа)
    merged: list[tuple[float, float]] = []
    for s, e in segs:
        if merged and s - merged[-1][1] < 0.3:
            merged[-1] = (merged[-1][0], e)
        else:
            merged.append((s, e))
    return [(s, e) for s, e in merged if e - s >= 0.1]


def compute(audio: np.ndarray, sr: int, transcript: str, long_pause_s: float = 2.0) -> dict:
    duration = len(audio) / sr if sr else 0.0
    segs = speech_segments(audio, sr)
    speech_s = sum(e - s for s, e in segs)
    pauses = [segs[i + 1][0] - segs[i][1] for i in range(len(segs) - 1)]
    fill = count_fillers(transcript)
    wpm = fill["word_count"] / (speech_s / 60) if speech_s > 1 else 0.0
    return {
        "duration_s": round(duration, 2),
        "speech_s": round(speech_s, 2),
        "words_per_minute": round(wpm, 1),
        "long_pauses": sum(1 for p in pauses if p >= long_pause_s),
        "longest_pause_s": round(max(pauses), 2) if pauses else 0.0,
        **fill,
    }
