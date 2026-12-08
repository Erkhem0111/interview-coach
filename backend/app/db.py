"""SQLAlchemy холболт. Анхдагч нь SQLite, DATABASE_URL-ээр солино."""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import settings


def _make_engine(url: str):
    kwargs: dict = {}
    if url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}  # FastAPI thread pool-той хамт
        if ":memory:" in url:
            kwargs["poolclass"] = StaticPool
    return create_engine(url, **kwargs)


engine = _make_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Хүснэгтүүдийг үүсгэнэ (байвал алгасна). Схем өөрчлөгдвөл жижиг төсөлд тул хуучин файлыг устгана."""
    from app import models  # noqa: F401  (хүснэгтүүдийг бүртгэнэ)

    Base.metadata.create_all(engine)
