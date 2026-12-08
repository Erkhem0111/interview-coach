"""Хуурамч горимд (USE_MOCKS=true) бүх endpoint ажиллаж байгааг шалгана. Ажиллуулах: cd backend && pytest"""

import json
import os

os.environ["USE_MOCKS"] = "true"

import numpy as np
from fastapi.testclient import TestClient

from app.main import app
from app.services import speech_metrics
from app.services.llm_service import GeminiEvaluation, normalize
from app.services.tts_service import mms_normalize

client = TestClient(app)
FILES = {"file": ("a.webm", b"fake", "audio/webm")}


def test_health():
    body = client.get("/health").json()
    assert body["status"] == "ok" and body["mocks"] is True


def test_questions():
    qs = client.get("/questions", params={"n": 3}).json()
    assert len(qs) == 3 and all("text" in q for q in qs)
    star = client.get("/questions", params={"category": "STAR", "n": 10}).json()
    assert star and all(q["category"] == "STAR" for q in star)


def test_tts_returns_wav():
    r = client.post("/tts", json={"text": "Өөрийгөө танилцуулна уу."})
    assert r.status_code == 200 and r.headers["content-type"] == "audio/wav"
    assert r.content[:4] == b"RIFF"


def test_stt():
    r = client.post("/stt", files=FILES)
    assert r.status_code == 200 and r.json()["stt"]["text"]


def test_answer_echoes_browser_body_language():
    body = {"eye_contact_pct": 72.5, "face_visible_pct": 98.0}
    r = client.post("/answer", data={"question": "Q", "body_language": json.dumps(body)}, files=FILES)
    out = r.json()
    assert r.status_code == 200
    assert out["body_language"] == body
    assert out["evaluation"]["max_total"] == 8
    assert set(out["evaluation"]["star"]) == {"situation", "task", "action", "result"}


def test_answer_without_body_language():
    r = client.post("/answer", data={"question": "Q"}, files=FILES)
    assert r.status_code == 200 and r.json()["body_language"] is None


def test_evaluate():
    r = client.post("/evaluate", json={"question": "Q", "answer": "A"})
    assert r.status_code == 200 and 0 <= r.json()["total"] <= 8


def test_normalize_clamps_star_scores():
    out = normalize({"situation": {"score": 5}, "task": {"score": "1"}, "action": None, "result": {"score": -3}})
    assert {k: v["score"] for k, v in out["star"].items()} == {"situation": 2, "task": 1, "action": 0, "result": 0}
    assert out["total"] == 3


def test_gemini_schema_is_valid_json_schema():
    schema = GeminiEvaluation.model_json_schema()
    assert {"situation", "task", "action", "result", "improvement", "summary"} <= set(schema["properties"])


def test_mms_normalize_maps_oe_to_fita():
    assert mms_normalize("Өдөр бүр өсөх") == "ѳдѳр бүр ѳсѳх"
    assert "ү" in mms_normalize("үг")  # ү нь толь бичигт байгаа, өөрчлөхгүй


def test_fillers_and_words():
    assert speech_metrics.count_fillers("Би тэгээд тэгээд энэ ажлыг хийсэн") == {"тэгээд": 2}
    assert speech_metrics.count_words("Өдөр бүр шинэ зүйл сурдаг") == 5


def test_pauses_and_wpm_with_energy_vad(monkeypatch):
    # Silero суусан машинд ч energy VAD-ийг шалгахын тулд Silero-г унтраана.
    monkeypatch.setattr(speech_metrics, "_silero_segments", lambda audio, sr: None)
    sr = 16_000
    t = np.arange(sr) / sr
    tone = (0.5 * np.sin(2 * np.pi * 200 * t)).astype(np.float32)
    silence = np.zeros(int(2.5 * sr), dtype=np.float32)
    audio = np.concatenate([tone, silence, tone])  # 1с яриа, 2.5с чимээгүй, 1с яриа
    m = speech_metrics.compute(audio, sr, "нэг хоёр гурав дөрөв")
    assert m["pauses"] == 1 and m["long_pauses"] == 1
    assert 1.8 <= m["speech_s"] <= 2.2
    assert 100 <= m["words_per_minute"] <= 140  # 4 үг / ~2 секунд


def test_silence_skips_stt_and_returns_empty_text(monkeypatch):
    """Чимээгүй бичлэгт Whisper дуудагдахгүй (hallucination-аас сэргийлнэ)."""
    from app.config import settings
    from app.routers import api

    monkeypatch.setattr(settings, "use_mocks", False)
    monkeypatch.setattr(api.audio, "to_wav16k", lambda p: p)
    monkeypatch.setattr(api.audio, "load_wav", lambda p: (np.zeros(32000, dtype="float32"), 16000))
    monkeypatch.setattr(speech_metrics, "_silero_segments", lambda audio, sr: None)

    def boom(_):
        raise AssertionError("STT дуудагдах ёсгүй")

    monkeypatch.setattr(api.stt_service, "transcribe", boom)
    r = TestClient(app).post("/answer", data={"question": "Асуулт"}, files={"file": ("a.wav", b"x", "audio/wav")})
    assert r.status_code == 200
    body = r.json()
    assert body["stt"]["text"] == "" and body["stt"]["no_speech"] is True
    assert body["evaluation"] is None
