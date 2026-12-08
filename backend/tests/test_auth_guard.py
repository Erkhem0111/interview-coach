"""Зардалтай endpoint-ууд (STT, TTS, Gemini) нэвтрэлтгүй хэрэглэгчид хаалттай."""

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app

client = TestClient(app)
FILES = {"file": ("a.webm", b"fake", "audio/webm")}


@pytest.fixture
def guarded(monkeypatch):
    monkeypatch.setattr(settings, "require_auth", True)


def test_ml_endpoints_require_login(guarded):
    assert client.post("/tts", json={"text": "Сайн уу"}).status_code == 401
    assert client.post("/stt", files=FILES).status_code == 401
    assert client.post("/evaluate", json={"question": "а", "answer": "б"}).status_code == 401
    assert client.post("/answer", data={"question": "а"}, files=FILES).status_code == 401
    assert client.post("/tts", json={"text": "Сайн уу"}, headers={"Authorization": "Bearer junk"}).status_code == 401


def test_ml_endpoints_work_with_token(guarded):
    body = {"name": "Гард Тест", "email": "guard@example.com", "password": "password123", "profession": "general", "status": "student"}
    token = client.post("/auth/signup", json=body).json()["token"]
    h = {"Authorization": f"Bearer {token}"}
    assert client.post("/tts", json={"text": "Сайн уу"}, headers=h).status_code == 200
    assert client.post("/answer", data={"question": "а"}, files=FILES, headers=h).status_code == 200


def test_health_and_questions_stay_public(guarded):
    assert client.get("/health").status_code == 200
    assert client.get("/questions?n=2").status_code == 200
