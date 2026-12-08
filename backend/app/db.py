"""SQLAlchemy холболт. Анхдагч нь SQLite, DATABASE_URL-ээр солино."""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import settings


def normalize_url(url: str) -> str:
    """Neon, Supabase зэрэг `postgresql://...` (эсвэл `postgres://`) өгдөг. Бид psycopg 3 драйвер ашиглана."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


def _make_engine(url: str):
    url = normalize_url(url)
    kwargs: dict = {}
    if url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}  # FastAPI thread pool-той хамт
        if ":memory:" in url:
            kwargs["poolclass"] = StaticPool
    else:
        kwargs["pool_pre_ping"] = True  # Neon "scale to zero" үед унтсан холболтыг шалгаж, шинээр нээнэ
        kwargs["pool_recycle"] = 300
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
