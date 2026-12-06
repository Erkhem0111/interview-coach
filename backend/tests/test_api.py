"""Хуурамч горимд (USE_MOCKS=true) бүх endpoint ажиллаж байгааг шалгана. Ажиллуулах: cd backend && pytest"""

import os

os.environ["USE_MOCKS"] = "true"

import numpy as np
from fastapi.testclient import TestClient

from app.main import app
from app.services import speech_metrics
from app.services.llm_service import _normalize
from app.services.video_service import head_angles, summarize

client = TestClient(app)


def test_health():
    assert client.get("/health").json() == {"status": "ok", "mocks": True}


def test_questions():
    qs = client.get("/questions", params={"n": 3}).json()
    assert len(qs) == 3 and all("text" in q for q in qs)
    star = client.get("/questions", params={"category": "STAR", "n": 10}).json()
    assert star and all(q["category"] == "STAR" for q in star)


def test_tts_returns_wav():
    r = client.post("/tts", json={"text": "Өөрийгөө танилцуулна уу."})
    assert r.status_code == 200 and r.headers["content-type"] == "audio/wav"
    assert r.content[:4] == b"RIFF"


def test_stt_and_answer():
    files = {"file": ("a.webm", b"fake", "video/webm")}
    r = client.post("/stt", files=files)
    assert r.status_code == 200 and r.json()["stt"]["text"]
    r = client.post("/answer", data={"question": "Өөрийгөө танилцуулна уу."}, files=files)
    body = r.json()
    assert r.status_code == 200
    assert set(body) >= {"stt", "speech", "evaluation", "body_language"}


def test_evaluate():
    r = client.post("/evaluate", json={"question": "Q", "answer": "A"})
    assert r.status_code == 200 and 1 <= r.json()["overall"] <= 5


def test_normalize_clamps_scores():
    out = _normalize({"scores": {"relevance": 9, "structure": "3", "specificity": None}, "strengths": ["a"] * 5})
    assert out["scores"] == {"relevance": 5, "structure": 3, "specificity": 1, "clarity": 1}
    assert len(out["strengths"]) == 3


def test_fillers():
    r = speech_metrics.count_fillers("Ааа би [эээ] тэгээд тэгээд энэ ажлыг хийсэн ммм")
    assert r["hesitations"] == 3
    assert r["filler_words"]["тэгээд"] == 2


def test_speech_segments_and_pauses():
    sr = 16_000
    t = np.arange(sr) / sr
    tone = 0.5 * np.sin(2 * np.pi * 200 * t).astype(np.float32)
    silence = np.zeros(int(2.5 * sr), dtype=np.float32)
    audio = np.concatenate([tone, silence, tone])  # 1с яриа, 2.5с чимээгүй, 1с яриа
    m = speech_metrics.compute(audio, sr, "нэг хоёр гурав дөрөв")
    assert m["long_pauses"] == 1
    assert 1.8 <= m["speech_s"] <= 2.2


def test_head_angles_identity_is_frontal():
    yaw, pitch = head_angles(np.eye(4))
    assert abs(yaw) < 1e-6 and abs(pitch) < 1e-6


def test_video_summary():
    frames = [
        {"face": True, "yaw": 0, "pitch": 0, "eye_contact": True, "smile": False},
        {"face": True, "yaw": 30, "pitch": 0, "eye_contact": False, "smile": True},
        {"face": False},
        {"face": True, "yaw": 0, "pitch": 5, "eye_contact": True, "smile": False},
    ]
    s = summarize(frames)
    assert s["face_visible_pct"] == 75.0 and s["eye_contact_pct"] == 50.0 and s["smile_pct"] == 25.0
