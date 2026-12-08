"""Нууц үгийн хэш (scrypt, stdlib) ба JWT token."""

import hashlib
import hmac
import os
import secrets
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.models import User

_SECRET_FILE = Path(__file__).resolve().parent.parent / ".jwt_secret"
_secret_cache: str | None = None


def _secret() -> str:
    """JWT_SECRET (.env) эсвэл backend/.jwt_secret файл. Файл байхгүй бол санамсаргүй үүсгэж хадгална."""
    global _secret_cache
    if settings.jwt_secret:
        return settings.jwt_secret
    if _secret_cache is None:
        if _SECRET_FILE.exists():
            _secret_cache = _SECRET_FILE.read_text(encoding="utf-8").strip()
        else:
            _secret_cache = secrets.token_hex(32)
            _SECRET_FILE.write_text(_secret_cache, encoding="utf-8")
    return _secret_cache


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str | None) -> bool:
    if not stored:  # Google-ээр бүртгүүлсэн, нууц үггүй
        return False
    try:
        scheme, salt_hex, digest_hex = stored.split("$")
        if scheme != "scrypt":
            return False
        digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), n=2**14, r=8, p=1, dklen=32)
        return hmac.compare_digest(digest.hex(), digest_hex)
    except ValueError:
        return False


def create_token(user_id: str) -> str:
    exp = datetime.now(timezone.utc) + timedelta(days=settings.jwt_expire_days)
    return jwt.encode({"sub": user_id, "exp": exp}, _secret(), algorithm="HS256")


_DUMMY_HASH = hash_password("dummy-password-for-timing")


def verify_or_dummy(password: str, stored: str | None) -> bool:
    """Хэрэглэгч олдоогүй үед ч ижил хугацаа зарцуулна (и-мэйл байгаа эсэхийг хугацаагаар таахаас сэргийлнэ)."""
    ok = verify_password(password, stored or _DUMMY_HASH)
    return ok and stored is not None


class LoginThrottle:
    """Буруу нууц үгийг тоолно: MAX_FAILS удаа алдвал WINDOW_S секунд түгжинэ. Нэг процессын санах ойд (жижиг төсөлд хангалттай)."""

    MAX_FAILS = 5
    WINDOW_S = 15 * 60

    def __init__(self) -> None:
        self._fails: dict[str, list[float]] = {}

    def _recent(self, key: str) -> list[float]:
        now = time.monotonic()
        recent = [t for t in self._fails.get(key, []) if now - t < self.WINDOW_S]
        self._fails[key] = recent
        return recent

    def blocked(self, key: str) -> bool:
        return len(self._recent(key)) >= self.MAX_FAILS

    def fail(self, key: str) -> None:
        self._recent(key).append(time.monotonic())

    def reset(self, key: str) -> None:
        self._fails.pop(key, None)


login_throttle = LoginThrottle()

_bearer = HTTPBearer(auto_error=False)


def current_user(
    cred: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User:
    unauthorized = HTTPException(status_code=401, detail="Нэвтрээгүй байна. Дахин нэвтэрнэ үү.")
    if cred is None:
        raise unauthorized
    try:
        user_id = jwt.decode(cred.credentials, _secret(), algorithms=["HS256"])["sub"]
    except (jwt.PyJWTError, KeyError):
        raise unauthorized from None
    user = db.get(User, user_id)
    if user is None:
        raise unauthorized
    # Уншсаны дараа транзакцыг шууд хаана. Үгүй бол удаан endpoint (Gemini, Whisper) ажиллах хугацаанд
    # холболт "idle in transaction" болж, Neon түүнийг таслан хүсэлт гацдаг.
    db.commit()
    return user


def require_user_for_ml(
    cred: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User | None:
    """Зардалтай endpoint-уудыг (STT, TTS, Gemini) нэвтэрсэн хэрэглэгчид л нээнэ. REQUIRE_AUTH=false бол шалгахгүй."""
    if not settings.require_auth:
        return None
    return current_user(cred, db)
