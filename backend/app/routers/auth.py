"""Бүртгэл, нэвтрэлт, профайл, тохиргоо."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.models import User
from app.services.google_auth import verify_google_credential
from app.security import (
    create_token,
    current_user,
    hash_password,
    login_throttle,
    verify_or_dummy,
    verify_password,
)

router = APIRouter()

Profession = Literal[
    "software", "marketing", "finance", "sales", "hr", "design",
    "engineering", "customer", "healthcare", "education", "law", "general",
]  # fmt: skip
Status = Literal["student", "graduate", "intern"]
EMAIL = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

DEFAULT_SETTINGS = {
    "interviewLanguage": "mn",
    "duration": 20,
    "level": "internship",
    "captions": True,
    "notifications": True,
    "reminders": True,
    "defaultMic": "",
    "defaultCamera": "",
}


class SignupIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(max_length=254, pattern=EMAIL)
    password: str = Field(min_length=8, max_length=128)
    profession: Profession = "general"
    status: Status = "student"


class LoginIn(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=128)


class ProfileIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    profession: Profession
    status: Status
    bio: str | None = Field(default=None, max_length=1000)
    study: str | None = Field(default=None, max_length=200)
    avatar: str | None = Field(default=None, max_length=400_000)


class SettingsIn(BaseModel):
    interviewLanguage: Literal["mn", "en"]
    duration: int = Field(ge=5, le=60)
    level: Literal["internship", "entry", "junior"]
    captions: bool
    notifications: bool
    reminders: bool
    defaultMic: str = Field(max_length=300)
    defaultCamera: str = Field(max_length=300)


class PasswordIn(BaseModel):
    current: str = Field(max_length=128)
    new: str = Field(min_length=8, max_length=128)


def user_out(u: User) -> dict:
    return {
        "name": u.name,
        "email": u.email,
        "profession": u.profession,
        "status": u.status,
        "bio": u.bio,
        "study": u.study,
        "avatar": u.avatar,
    }


def _payload(u: User, token: str | None = None) -> dict:
    out = {"user": user_out(u), "settings": {**DEFAULT_SETTINGS, **(u.settings or {})}}
    if token:
        out["token"] = token
    return out


@router.post("/auth/signup", status_code=201)
def signup(body: SignupIn, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="Энэ и-мэйл бүртгэлтэй байна.")
    user = User(
        email=email,
        name=body.name.strip(),
        password_hash=hash_password(body.password),
        profession=body.profession,
        status=body.status,
        settings=dict(DEFAULT_SETTINGS),
    )
    db.add(user)
    db.commit()
    return _payload(user, create_token(user.id))


@router.post("/auth/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    if login_throttle.blocked(email):
        raise HTTPException(status_code=429, detail="Хэт олон удаа буруу оролдлоо. 15 минутын дараа дахин оролдоно уу.")
    user = db.scalar(select(User).where(User.email == email))
    if not verify_or_dummy(body.password, user.password_hash if user else None):
        login_throttle.fail(email)
        raise HTTPException(status_code=401, detail="И-мэйл эсвэл нууц үг буруу байна.")
    login_throttle.reset(email)
    return _payload(user, create_token(user.id))


class GoogleIn(BaseModel):
    credential: str = Field(min_length=20, max_length=4096)


@router.post("/auth/google")
def google_login(body: GoogleIn, db: Session = Depends(get_db)):
    """Google-ийн ID token → манай JWT. Анхны удаа бол хэрэглэгч автоматаар үүснэ."""
    if not settings.google_client_id:
        raise HTTPException(status_code=503, detail="Google нэвтрэлт тохируулаагүй байна.")
    try:
        info = verify_google_credential(body.credential)
    except ValueError:
        raise HTTPException(status_code=401, detail="Google-ийн нэвтрэлт хүчингүй байна. Дахин оролдоно уу.") from None
    if not info["email"] or not info["email_verified"]:
        raise HTTPException(status_code=401, detail="Google хаягийн и-мэйл баталгаажаагүй байна.")
    user = db.scalar(select(User).where(User.google_sub == info["sub"]))
    if user is None:
        user = db.scalar(select(User).where(User.email == info["email"]))
        if user is not None:  # өмнө нь нууц үгээр бүртгүүлсэн и-мэйл: Google (баталгаажсан и-мэйл)-тэй холбоно
            user.google_sub = info["sub"]
        else:
            user = User(
                email=info["email"],
                name=(info["name"] or info["email"].split("@")[0])[:100],
                password_hash=None,
                google_sub=info["sub"],
                settings=dict(DEFAULT_SETTINGS),
            )
            db.add(user)
        db.commit()
    return _payload(user, create_token(user.id))


@router.get("/me")
def me(user: User = Depends(current_user)):
    return _payload(user)


@router.put("/me")
def update_profile(body: ProfileIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    user.name = body.name.strip()
    user.profession = body.profession
    user.status = body.status
    user.bio = body.bio
    user.study = body.study
    user.avatar = body.avatar
    db.commit()
    return user_out(user)


@router.put("/me/settings")
def update_settings(body: SettingsIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    user.settings = body.model_dump()
    db.commit()
    return user.settings


@router.put("/me/password", status_code=204)
def change_password(body: PasswordIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.password_hash and not verify_password(body.current, user.password_hash):  # Google хэрэглэгч анх удаа нууц үг тавьж болно
        raise HTTPException(status_code=400, detail="Одоогийн нууц үг буруу байна.")
    user.password_hash = hash_password(body.new)
    db.commit()
    return Response(status_code=204)


@router.delete("/me", status_code=204)
def delete_account(user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.delete(user)  # ярилцлагын түүх хамт устана (cascade)
    db.commit()
    return Response(status_code=204)
