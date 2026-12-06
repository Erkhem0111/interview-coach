"""Тохиргоо: бүх утгыг орчны хувьсагч (.env)-аас уншина."""

import os
from dataclasses import dataclass, field
from pathlib import Path

try:
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
except ImportError:  # python-dotenv суугаагүй бол зүгээр алгасна
    pass


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


@dataclass
class Settings:
    # true бол загвар ачаалахгүй, хуурамч өгөгдөл буцаана (frontend хөгжүүлэхэд)
    use_mocks: bool = field(default_factory=lambda: _bool("USE_MOCKS", True))

    # STT
    stt_model: str = field(default_factory=lambda: os.getenv("STT_MODEL", "Blgn94/whisper-small-mn-v3"))

    # TTS (F5-TTS)
    tts_model: str = field(default_factory=lambda: os.getenv("TTS_MODEL", "F5TTS_v1_Base"))
    tts_ckpt: str = field(default_factory=lambda: os.getenv("TTS_CKPT", ""))
    tts_vocab: str = field(default_factory=lambda: os.getenv("TTS_VOCAB", ""))
    tts_ref_audio: str = field(default_factory=lambda: os.getenv("TTS_REF_AUDIO", ""))
    tts_ref_text: str = field(default_factory=lambda: os.getenv("TTS_REF_TEXT", ""))

    # LLM (Ollama)
    ollama_url: str = field(default_factory=lambda: os.getenv("OLLAMA_URL", "http://localhost:11434"))
    llm_model: str = field(default_factory=lambda: os.getenv("LLM_MODEL", "gemma3"))

    # Видео
    face_model_path: str = field(
        default_factory=lambda: os.getenv("FACE_MODEL_PATH", "models/face_landmarker.task")
    )
    video_fps: float = field(default_factory=lambda: float(os.getenv("VIDEO_FPS", "2")))

    cors_origins: list[str] = field(
        default_factory=lambda: [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")]
    )


settings = Settings()
