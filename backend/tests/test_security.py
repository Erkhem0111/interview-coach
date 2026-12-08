"""Нэвтрэх оролдлогын хязгаар, upload-ийн хэмжээ."""

from fastapi.testclient import TestClient

from app.main import app
from app.routers import api
from app.security import login_throttle

client = TestClient(app)


def test_login_locks_after_repeated_failures_and_resets_on_success():
    email = "lock@example.com"
    body = {"name": "Түгжих Тест", "email": email, "password": "password123", "profession": "general", "status": "student"}
    assert client.post("/auth/signup", json=body).status_code == 201
    for _ in range(login_throttle.MAX_FAILS):
        assert client.post("/auth/login", json={"email": email, "password": "wrong-pass"}).status_code == 401
    # түгжигдсэн: зөв нууц үг ч 429
    assert client.post("/auth/login", json={"email": email, "password": "password123"}).status_code == 429
    login_throttle.reset(email)
    assert client.post("/auth/login", json={"email": email, "password": "password123"}).status_code == 200


def test_unknown_email_is_throttled_too():
    for _ in range(login_throttle.MAX_FAILS):
        assert client.post("/auth/login", json={"email": "ghost@example.com", "password": "whatever1"}).status_code == 401
    assert client.post("/auth/login", json={"email": "ghost@example.com", "password": "whatever1"}).status_code == 429
    login_throttle.reset("ghost@example.com")


def test_oversized_audio_rejected(monkeypatch):
    monkeypatch.setattr(api, "MAX_AUDIO_BYTES", 10)
    r = client.post("/answer", data={"question": "Асуулт"}, files={"file": ("a.webm", b"x" * 50, "audio/webm")})
    assert r.status_code == 413
