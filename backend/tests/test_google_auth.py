"""Google нэвтрэлт: token шалгалтыг хуурамчаар орлуулж, хэрэглэгч үүсгэх/холбох урсгалыг шалгана."""

from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.routers import auth

client = TestClient(app)
CRED = {"credential": "x" * 40}


def fake(info):
    def _verify(_):
        if info is None:
            raise ValueError("bad token")
        return info

    return _verify


def info(sub="g-111", email="guser@example.com", verified=True, name="Гүүгл Хэрэглэгч"):
    return {"sub": sub, "email": email, "email_verified": verified, "name": name}


def test_disabled_without_client_id(monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "")
    assert client.post("/auth/google", json=CRED).status_code == 503


def test_invalid_and_unverified_rejected(monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "cid")
    monkeypatch.setattr(auth, "verify_google_credential", fake(None))
    assert client.post("/auth/google", json=CRED).status_code == 401
    monkeypatch.setattr(auth, "verify_google_credential", fake(info(verified=False)))
    assert client.post("/auth/google", json=CRED).status_code == 401


def test_creates_user_then_logs_in_again(monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "cid")
    monkeypatch.setattr(auth, "verify_google_credential", fake(info()))
    first = client.post("/auth/google", json=CRED)
    assert first.status_code == 200 and first.json()["user"]["email"] == "guser@example.com"
    again = client.post("/auth/google", json=CRED)
    assert again.status_code == 200
    h = {"Authorization": f"Bearer {again.json()['token']}"}
    assert client.get("/me", headers=h).status_code == 200
    # нууц үггүй тул и-мэйл/нууц үгээр нэвтэрч чадахгүй
    assert client.post("/auth/login", json={"email": "guser@example.com", "password": "anything1"}).status_code == 401
    # Google хэрэглэгч анх удаа нууц үг тавьж болно
    assert client.put("/me/password", headers=h, json={"current": "", "new": "newpassword1"}).status_code == 204
    assert client.post("/auth/login", json={"email": "guser@example.com", "password": "newpassword1"}).status_code == 200


def test_links_existing_password_account(monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "cid")
    body = {"name": "Хуучин Хэрэглэгч", "email": "old@example.com", "password": "password123",
            "profession": "general", "status": "student"}  # fmt: skip
    assert client.post("/auth/signup", json=body).status_code == 201
    monkeypatch.setattr(auth, "verify_google_credential", fake(info(sub="g-222", email="old@example.com")))
    r = client.post("/auth/google", json=CRED)
    assert r.status_code == 200 and r.json()["user"]["name"] == "Хуучин Хэрэглэгч"  # шинэ хэрэглэгч үүссэнгүй
    assert client.post("/auth/login", json={"email": "old@example.com", "password": "password123"}).status_code == 200
