import numpy as np

from app.services import speech_metrics as sm


def test_count_syllables_vowel_groups():
    assert sm.count_syllables("Сайн байна уу") == 4  # сайн(1) байна(2) уу(1: урт эгшиг)
    assert sm.count_syllables("өөрөө") == 2  # өө-рөө
    assert sm.count_syllables("") == 0


def test_classify_pace_uses_mongolian_reference():
    mean, sd = sm.MN_SYLLABLES_PER_SEC_MEAN, sm.MN_SYLLABLES_PER_SEC_SD
    assert sm.classify_pace(mean, 20) == "typical"
    assert sm.classify_pace(mean - 0.5 * sd, 20) == "typical"
    assert sm.classify_pace(mean - 1.5 * sd, 20) == "slow"
    assert sm.classify_pace(mean + 1.5 * sd, 20) == "fast"
    assert sm.classify_pace(0, 20) == "insufficient"
    assert sm.classify_pace(mean, 0.5) == "insufficient"


def test_average_mongolian_speaker_is_not_flagged_fast():
    # 5.36 үе/сек ≈ 155+ үг/мин (2 үе/үг). Англи хэлний "155 үг/мин"-ийн босго үүнийг "хурдан" гэж андуурч байсан.
    sps = sm.MN_SYLLABLES_PER_SEC_MEAN
    assert sm.classify_pace(sps, 30) == "typical"


def test_compute_reports_short_pause_and_syllable_rate(monkeypatch):
    monkeypatch.setattr(sm, "_silero_segments", lambda audio, sr: None)  # energy VAD-ийг шалгана
    sr = 16_000
    t = np.arange(sr) / sr
    tone = (0.5 * np.sin(2 * np.pi * 200 * t)).astype(np.float32)
    audio = np.concatenate([tone, np.zeros(int(0.6 * sr), dtype=np.float32), tone])  # 1с яриа, 0.6с чимээгүй, 1с яриа
    m = sm.compute(audio, sr, "сайн байна уу")  # 4 үе
    assert m["pauses_250ms"] == 1
    assert m["pauses"] == 0  # 1 секундээс богино тул "завсарлага" биш
    assert 0.5 <= m["mean_pause_s"] <= 0.7
    assert m["syllable_count"] == 4
    assert 1.8 <= m["speech_s"] <= 2.2
    assert 1.8 <= m["syllables_per_second"] <= 2.2
    assert m["pace_status"] == "slow"
