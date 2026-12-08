import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.db import init_db
from app.routers import auth, cv, sessions
from app.routers.api import router


def _preload_models() -> None:
    """Загваруудыг ард нь ачаална (сервер шууд хүсэлт хүлээж авна). Алдаа гарвал эхний хүсэлт дээр дахин оролдоно."""
    import numpy as np

    from app.services import speech_metrics, stt_service, tts_service
    from app.services.locks import stt_lock, tts_lock

    try:
        with stt_lock:
            stt_service._pipeline()
        speech_metrics._silero_segments(np.zeros(16000, dtype=np.float32), 16000)
        if settings.tts_backend == "mms":
            with tts_lock:
                tts_service._mms()
        print("Загварууд ачаалагдлаа.", flush=True)
    except Exception as e:  # noqa: BLE001
        print(f"Загвар урьдчилж ачаалж чадсангүй (эхний хүсэлт дээр дахин оролдоно): {e}", flush=True)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    if settings.preload_models and not settings.use_mocks:
        threading.Thread(target=_preload_models, daemon=True).start()
    yield

app = FastAPI(title="Ярилцлагын AI дасгалжуулагч", version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(auth.router)
app.include_router(sessions.router)
app.include_router(cv.router)
