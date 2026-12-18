"""Гацахаас сэргийлэх хамгаалалтууд: Gemini timeout, ffmpeg timeout, /health async."""

import inspect
import subprocess

import pytest

from app.routers import api
from app.services import audio, llm_service


def test_gemini_client_has_timeout(monkeypatch):
    monkeypatch.setattr(llm_service.settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(llm_service.settings, "llm_timeout_s", 45)
    client = llm_service.make_client()
    assert client._api_client._http_options.timeout == 45_000


def test_ffmpeg_timeout_becomes_runtime_error(monkeypatch, tmp_path):
    def hang(*args, **kwargs):
        assert kwargs.get("timeout") == audio.FFMPEG_TIMEOUT_S
        raise subprocess.TimeoutExpired(cmd="ffmpeg", timeout=kwargs["timeout"])

    monkeypatch.setattr(audio.shutil, "which", lambda _: "/usr/bin/ffmpeg")
    monkeypatch.setattr(audio.subprocess, "run", hang)
    src = tmp_path / "a.webm"
    src.write_bytes(b"x")
    with pytest.raises(RuntimeError):
        audio.to_wav16k(src)


def test_health_is_async():
    # Sync бол thread pool дүүрсэн үед /health ч гацна.
    assert inspect.iscoroutinefunction(api.health)
