"""Бүртгэл, нэвтрэлт, профайл, ярилцлагын түүх, CV: DB-тэй бүтэн урсгал."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
SIGNUP = {"name": "Номин Эрдэнэ", "email": "nomin@example.com", "password": "password123",
          "profession": "marketing", "status": "student"}  # fmt: skip


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def signup(email: str = "nomin@example.com") -> str:
    r = client.post("/auth/signup", json={**SIGNUP, "email": email})
    assert r.status_code == 201, r.text
    return r.json()["token"]


def session_body(sid: str = "11111111-aaaa", score: int = 70) -> dict:
    return {"id": sid, "date": "2026-12-08T10:30:00.000Z", "profession": "marketing", "type": "mixed",
            "level": "internship", "duration": 5, "language": "mn", "score": score, "status": "completed",
            "transcript": [{"id": "m1", "role": "ai", "text": "Асуулт", "timestamp": "2026-12-08T10:30:00Z"}],
            "answers": [{"question": "Асуулт", "stt": {"text": "Хариулт", "model": "x"}}]}  # fmt: skip


def test_signup_login_me_flow():
    token = signup("flow@example.com")
    assert client.post("/auth/signup", json={**SIGNUP, "email": "FLOW@example.com"}).status_code == 409
    bad = client.post("/auth/login", json={"email": "flow@example.com", "password": "wrongpass"})
    assert bad.status_code == 401
    ok = client.post("/auth/login", json={"email": "Flow@Example.com", "password": SIGNUP["password"]})
    assert ok.status_code == 200
    me = client.get("/me", headers=auth(token)).json()
    assert me["user"]["email"] == "flow@example.com" and me["user"]["profession"] == "marketing"
    assert me["settings"]["interviewLanguage"] == "mn"
    assert "password" not in str(me)


def test_validation_and_auth_required():
    assert client.post("/auth/signup", json={**SIGNUP, "email": "nope"}).status_code == 422
    assert client.post("/auth/signup", json={**SIGNUP, "email": "a@b.mn", "password": "short"}).status_code == 422
    assert client.get("/me").status_code == 401
    assert client.get("/me", headers=auth("garbage")).status_code == 401
    assert client.get("/sessions").status_code == 401


def test_update_profile_settings_password():
    token = signup("prof@example.com")
    h = auth(token)
    r = client.put("/me", headers=h, json={"name": "Шинэ нэр", "profession": "software", "status": "graduate",
                                           "bio": "Намтар", "study": "МУИС", "avatar": None})  # fmt: skip
    assert r.status_code == 200 and r.json()["name"] == "Шинэ нэр"
    s = {"interviewLanguage": "en", "duration": 30, "level": "entry", "captions": False,
         "notifications": True, "reminders": False, "defaultMic": "", "defaultCamera": ""}  # fmt: skip
    assert client.put("/me/settings", headers=h, json=s).status_code == 200
    assert client.get("/me", headers=h).json()["settings"]["duration"] == 30
    assert client.put("/me/settings", headers=h, json={**s, "duration": 999}).status_code == 422
    wrong = client.put("/me/password", headers=h, json={"current": "wrongwrong", "new": "newpassword1"})
    assert wrong.status_code == 400
    assert client.put("/me/password", headers=h, json={"current": SIGNUP["password"], "new": "newpassword1"}).status_code == 204
    assert client.post("/auth/login", json={"email": "prof@example.com", "password": "newpassword1"}).status_code == 200


def test_sessions_crud_and_isolation():
    a, b = signup("a@example.com"), signup("b@example.com")
    r = client.post("/sessions", headers=auth(a), json=session_body("aaaaaaaa-1", 80))
    assert r.status_code == 200 and r.json()["date"].endswith("Z")
    client.post("/sessions", headers=auth(a), json=session_body("aaaaaaaa-2", 60))
    # ижил id-г дахин илгээхэд шинэчлэгдэнэ, давхардахгүй
    client.post("/sessions", headers=auth(a), json=session_body("aaaaaaaa-1", 85))
    listing = client.get("/sessions", headers=auth(a)).json()
    assert len(listing) == 2 and {s["score"] for s in listing} == {85, 60}
    assert listing[0]["answers"][0]["stt"]["text"] == "Хариулт"
    # өөр хэрэглэгч харахгүй, засахгүй, устгахгүй
    assert client.get("/sessions", headers=auth(b)).json() == []
    assert client.get("/sessions/aaaaaaaa-1", headers=auth(b)).status_code == 404
    assert client.post("/sessions", headers=auth(b), json=session_body("aaaaaaaa-1")).status_code == 409
    assert client.delete("/sessions/aaaaaaaa-1", headers=auth(b)).status_code == 404
    assert client.delete("/sessions/aaaaaaaa-1", headers=auth(a)).status_code == 204
    assert len(client.get("/sessions", headers=auth(a)).json()) == 1


def test_delete_account_removes_history():
    token = signup("gone@example.com")
    client.post("/sessions", headers=auth(token), json=session_body("gone-0001"))
    assert client.delete("/me", headers=auth(token)).status_code == 204
    assert client.get("/me", headers=auth(token)).status_code == 401
    assert client.post("/auth/login", json={"email": "gone@example.com", "password": SIGNUP["password"]}).status_code == 401


def test_cv_analyze_mock_and_validation():
    h = auth(signup("cv@example.com"))
    ok = client.post("/cv/analyze", headers=h, files={"file": ("cv.txt", "Ур чадвар: Excel".encode(), "text/plain")})
    assert ok.status_code == 200 and ok.json()["skills"] and ok.json()["name"] == "cv.txt"
    bad = client.post("/cv/analyze", headers=h, files={"file": ("cv.exe", b"x", "application/octet-stream")})
    assert bad.status_code == 422
    empty = client.post("/cv/analyze", headers=h, files={"file": ("cv.txt", b"   ", "text/plain")})
    assert empty.status_code == 422
    assert client.post("/cv/analyze", files={"file": ("cv.txt", b"x", "text/plain")}).status_code == 401
