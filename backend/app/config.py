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
    # true бол загвар, API дуудахгүй, хуурамч өгөгдөл буцаана (frontend хөгжүүлэх, тест)
    use_mocks: bool = field(default_factory=lambda: _bool("USE_MOCKS", True))

    # STT — бэлэн монгол Whisper загвар (Hugging Face)
    stt_model: str = field(default_factory=lambda: os.getenv("STT_MODEL", "Blgn94/whisper-small-mn-v3"))

    # TTS — mms (Meta-ийн бэлэн загвар) | f5 (өөрсдийн, туршилт) | none (асуултыг зөвхөн текстээр)
    tts_backend: str = field(default_factory=lambda: os.getenv("TTS_BACKEND", "mms").lower())
    mms_model: str = field(default_factory=lambda: os.getenv("MMS_MODEL", "facebook/mms-tts-mon"))
    tts_ckpt: str = field(default_factory=lambda: os.getenv("TTS_CKPT", ""))
    tts_vocab: str = field(default_factory=lambda: os.getenv("TTS_VOCAB", ""))
    tts_ref_audio: str = field(default_factory=lambda: os.getenv("TTS_REF_AUDIO", ""))
    tts_ref_text: str = field(default_factory=lambda: os.getenv("TTS_REF_TEXT", ""))

    # LLM — Gemini API
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", ""))
    llm_model: str = field(default_factory=lambda: os.getenv("LLM_MODEL", "gemini-3.5-flash"))
    # Заавал биш: үндсэн загвар түр ачаалалтай (503) үед ашиглах нөөц загвар. Жишээ: gemini-3.5-flash-lite
    llm_fallback_model: str = field(default_factory=lambda: os.getenv("LLM_FALLBACK_MODEL", ""))
    # Gemini нэг дуудлагын дээд хугацаа (сек). Хариу ирэхгүй бол хүсэлт тэр чигтээ гацахаас сэргийлнэ.
    llm_timeout_s: int = field(default_factory=lambda: int(os.getenv("LLM_TIMEOUT_S", "60")))

    # Өгөгдлийн сан. Анхдагч нь backend/ дотор SQLite файл (хувийн мэдээлэл тул git-д орохгүй). Өөр DB бол DATABASE_URL.
    database_url: str = field(
        default_factory=lambda: os.getenv(
            "DATABASE_URL", f"sqlite:///{Path(__file__).resolve().parent.parent / 'interview_coach.db'}"
        )
    )
    # JWT гарын үсгийн түлхүүр. Хоосон бол backend/.jwt_secret файлд автоматаар үүсгэж хадгална.
    jwt_secret: str = field(default_factory=lambda: os.getenv("JWT_SECRET", ""))
    jwt_expire_days: int = field(default_factory=lambda: int(os.getenv("JWT_EXPIRE_DAYS", "14")))

    # Google-ээр нэвтрэх: Google Cloud Console-ийн OAuth Web Client ID. Хоосон бол Google нэвтрэлт унтраастай.
    google_client_id: str = field(default_factory=lambda: os.getenv("GOOGLE_CLIENT_ID", ""))

    # true бол /stt /tts /evaluate /answer нэвтэрсэн хэрэглэгчид л нээлттэй (интернетэд гаргахад заавал true).
    require_auth: bool = field(default_factory=lambda: _bool("REQUIRE_AUTH", True))

    # Асаахад STT, TTS, VAD загваруудыг ард нь ачаалж, эхний хэрэглэгч 40+ секунд хүлээхгүй байлгана.
    preload_models: bool = field(default_factory=lambda: _bool("PRELOAD_MODELS", True))

    cors_origins: list[str] = field(
        default_factory=lambda: [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")]
    )


settings = Settings()
