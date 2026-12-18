"""Бүх endpoint. Тайлбарыг docs/api.md-ээс үзнэ үү.

Видео сервер рүү ИРЭХГҮЙ: биеийн хэлэмжийг browser дотор MediaPipe тооцоод зөвхөн тоон үр дүнг илгээнэ.
"""

import json
import os
import random
import shutil
import tempfile
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.config import settings
from app.security import require_user_for_ml
from app.services import audio, llm_service, speech_metrics, stt_service, tts_service

router = APIRouter()

QUESTIONS = json.loads((Path(__file__).resolve().parent.parent / "data" / "questions.json").read_text(encoding="utf-8"))


MAX_AUDIO_BYTES = 25 * 1024 * 1024  # ~10 минутын webm/opus-аас хамаагүй их


def _save_upload(upload: UploadFile) -> Path:
    suffix = Path(upload.filename or "").suffix or ".bin"
    fd, name = tempfile.mkstemp(suffix=suffix)
    # mkstemp нээлттэй fd буцаадаг. Хаахгүй бол Windows дээр unlink() PermissionError өгнө.
    with os.fdopen(fd, "wb") as f:
        shutil.copyfileobj(upload.file, f)
    path = Path(name)
    if path.stat().st_size > MAX_AUDIO_BYTES:
        path.unlink(missing_ok=True)
        raise HTTPException(status_code=413, detail="Бичлэг хэт том байна (25MB-аас бага байх ёстой).")
    return path


def _run(fn, *args):
    """Сервисийн алдааг ойлгомжтой HTTP алдаа болгоно."""
    try:
        return fn(*args)
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e


MOCK_SPEECH = {
    "duration_s": 41.0, "speech_s": 34.5, "word_count": 68, "words_per_minute": 118.3,
    "speech_ratio_pct": 84.1, "syllable_count": 140, "syllables_per_second": 4.06, "pace_status": "slow",
    "pauses_250ms": 9, "mean_pause_s": 0.62,
    "pauses": 4, "long_pauses": 1, "longest_pause_s": 2.4, "filler_words": {"тэгээд": 3}, "vad": "mock",
}

MIN_SPEECH_S = 1.0  # үүнээс бага яриа илрэхгүй бол STT дуудахгүй


def _transcribe_with_metrics(path: Path) -> dict:
    if settings.use_mocks:
        return {"stt": stt_service.transcribe(""), "speech": MOCK_SPEECH}
    wav = _run(audio.to_wav16k, path)
    try:
        samples, sr = audio.load_wav(wav)
        # Чимээгүй бичлэгт Whisper үг зохиодог (hallucination). Яриа байгаа эсэхийг VAD-аар эхлээд шалгана.
        if speech_metrics.compute(samples, sr, "")["speech_s"] < MIN_SPEECH_S:
            return {
                "stt": {"text": "", "model": settings.stt_model, "no_speech": True},
                "speech": speech_metrics.compute(samples, sr, ""),
            }
        stt = _run(stt_service.transcribe, str(wav))
        return {"stt": stt, "speech": speech_metrics.compute(samples, sr, stt["text"])}
    finally:
        wav.unlink(missing_ok=True)


@router.get("/health")
async def health():
    # async: ML хүсэлтүүд thread pool-ыг дүүргэсэн үед ч /health хариулна.
    return {
        "status": "ok",
        "mocks": settings.use_mocks,
        "stt_model": settings.stt_model,
        "tts_backend": settings.tts_backend,
        "llm_model": settings.llm_model,
    }


@router.get("/questions")
def questions(category: str | None = None, n: int = 5):
    pool = [q for q in QUESTIONS if not category or q["category"] == category]
    return random.sample(pool, k=min(n, len(pool)))


@router.post("/stt", dependencies=[Depends(require_user_for_ml)])
def stt(file: UploadFile = File(...)):
    path = _save_upload(file)
    try:
        return _transcribe_with_metrics(path)
    finally:
        path.unlink(missing_ok=True)


class TTSRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)


@router.post("/tts", dependencies=[Depends(require_user_for_ml)], response_class=Response, responses={200: {"content": {"audio/wav": {}}}})
def tts(req: TTSRequest):
    return Response(content=_run(tts_service.synthesize, req.text), media_type="audio/wav")


class EvaluateRequest(BaseModel):
    question: str = Field(min_length=1)
    answer: str = Field(min_length=1)


@router.post("/evaluate", dependencies=[Depends(require_user_for_ml)])
def evaluate(req: EvaluateRequest):
    try:
        return llm_service.evaluate(req.question, req.answer)
    except Exception as e:  # API key байхгүй, сүлжээ гэх мэт
        raise HTTPException(status_code=503, detail=f"LLM алдаа: {e}") from e


@router.post("/answer", dependencies=[Depends(require_user_for_ml)])
def answer(
    question: str = Form(...),
    file: UploadFile = File(..., description="Зөвхөн аудио (webm/ogg/mp4/wav)"),
    body_language: str | None = Form(None, description="Browser-ийн MediaPipe-ийн үр дүн, JSON"),
):
    """Нэг хариултыг бүтнээр нь боловсруулна: аудио → STT + ярианы хэмжүүр + Gemini STAR үнэлгээ."""
    path = _save_upload(file)
    try:
        speech = _transcribe_with_metrics(path)
    finally:
        path.unlink(missing_ok=True)

    text = speech["stt"]["text"]
    try:
        evaluation = llm_service.evaluate(question, text) if text else None
    except Exception as e:  # LLM унасан ч бусад үр дүнгээ буцаана
        evaluation = {"error": f"LLM алдаа: {e}"}

    body = None
    if body_language:
        try:
            body = json.loads(body_language)
        except json.JSONDecodeError:
            body = None
    return {"question": question, **speech, "evaluation": evaluation, "body_language": body}
