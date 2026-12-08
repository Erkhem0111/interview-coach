"""Ярилцлагын түүх. Хэрэглэгч зөвхөн өөрийнхөө бичлэгийг харна."""

from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import InterviewSession, User
from app.routers.auth import Profession
from app.security import current_user

router = APIRouter()


class SessionIn(BaseModel):
    id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    date: datetime
    profession: Profession
    type: Literal["behavioral", "role", "mixed"]
    level: Literal["internship", "entry", "junior"]
    duration: int = Field(ge=0, le=600)
    language: Literal["mn", "en"] = "mn"
    score: int = Field(ge=0, le=100)
    status: Literal["completed", "inProgress"] = "completed"
    transcript: list[dict] | None = None
    answers: list[dict] | None = None


def _utc_naive(dt: datetime) -> datetime:
    return dt.astimezone(timezone.utc).replace(tzinfo=None) if dt.tzinfo else dt


def session_out(s: InterviewSession) -> dict:
    return {
        "id": s.id,
        "date": s.date.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z"),
        "profession": s.profession,
        "type": s.type,
        "level": s.level,
        "duration": s.duration,
        "language": s.language,
        "score": s.score,
        "status": s.status,
        "transcript": s.transcript,
        "answers": s.answers,
    }


def _own(db: Session, user: User, session_id: str) -> InterviewSession:
    row = db.get(InterviewSession, session_id)
    if row is None or row.user_id != user.id:
        raise HTTPException(status_code=404, detail="Ярилцлага олдсонгүй.")
    return row


@router.get("/sessions")
def list_sessions(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(InterviewSession).where(InterviewSession.user_id == user.id).order_by(InterviewSession.date.desc())
    )
    return [session_out(r) for r in rows]


@router.post("/sessions")
def save_session(body: SessionIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Үүсгэнэ. Ижил id-тай өөрийн бичлэг байвал шинэчилнэ (дахин илгээхэд давхардахгүй)."""
    row = db.get(InterviewSession, body.id)
    if row is not None and row.user_id != user.id:
        raise HTTPException(status_code=409, detail="Энэ id аль хэдийн ашиглагдсан байна.")
    if row is None:
        row = InterviewSession(id=body.id, user_id=user.id)
        db.add(row)
    row.date = _utc_naive(body.date)
    for key in ("profession", "type", "level", "duration", "language", "score", "status", "transcript", "answers"):
        setattr(row, key, getattr(body, key))
    db.commit()
    return session_out(row)


@router.get("/sessions/{session_id}")
def get_session(session_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return session_out(_own(db, user, session_id))


@router.delete("/sessions/{session_id}", status_code=204)
def delete_session(session_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.delete(_own(db, user, session_id))
    db.commit()
    return Response(status_code=204)
