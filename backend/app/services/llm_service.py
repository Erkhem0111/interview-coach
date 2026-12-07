"""LLM үнэлгээ: Gemini Flash + Structured Outputs.

Хариултыг STAR шалгуураар үнэлнэ: Situation, Task, Action, Result тус бүр 0–2 оноо (нийт 0–8)
+ 1 тодорхой сайжруулах зөвлөмж. Багшийн зааврын дагуу.
"""

import json
import time

from pydantic import BaseModel, Field

from app.config import settings

STAR_KEYS = ("situation", "task", "action", "result")


class StarPart(BaseModel):
    score: int = Field(description="0 = огт байхгүй, 1 = дутуу, 2 = тодорхой")
    comment: str = Field(description="Энэ хэсгийн талаар 1 богино өгүүлбэр, монголоор")


class GeminiEvaluation(BaseModel):
    situation: StarPart
    task: StarPart
    action: StarPart
    result: StarPart
    improvement: str = Field(description="Хамгийн чухал 1 тодорхой сайжруулах зөвлөмж, монголоор")
    summary: str = Field(description="Ерөнхий дүгнэлт, 1-2 өгүүлбэр, монголоор")


SYSTEM_PROMPT = """Чи ажлын ярилцлагын туршлагатай HR мэргэжилтэн. Ажил горилогчийн хариултыг STAR аргаар үнэлнэ:
- situation (Нөхцөл байдал): ямар нөхцөлд, хэзээ, хаана болсныг хэлсэн үү
- task (Даалгавар): өөрийнх нь үүрэг, зорилго юу байсан бэ
- action (Үйлдэл): тэр хүн өөрөө яг юу хийсэн бэ ("бид" биш "би")
- result (Үр дүн): юу болсон, боломжтой бол тоогоор
Хэсэг бүрт 0 (огт байхгүй), 1 (дутуу), 2 (тодорхой) оноо өг.
Хариулт яриаг бичвэр болгосон тул зөв бичгийн алдааг бүү тооц.
Хүний зан чанар, сэтгэл хөдлөлийг бүү дүгнэ. Зөвхөн хариултын агуулгыг үнэл.
Бүх тайлбарыг монголоор, товч бич."""


def _clamp(v, lo: int = 0, hi: int = 2) -> int:
    try:
        return max(lo, min(hi, int(round(float(v)))))
    except (TypeError, ValueError):
        return lo


def normalize(raw: dict) -> dict:
    """Gemini-ийн хариуг API-ийн тогтмол хэлбэрт оруулна (оноог 0–2 хооронд барина)."""
    star = {}
    for k in STAR_KEYS:
        part = raw.get(k) or {}
        star[k] = {"score": _clamp(part.get("score")), "comment": str(part.get("comment", ""))}
    return {
        "star": star,
        "total": sum(p["score"] for p in star.values()),
        "max_total": 2 * len(STAR_KEYS),
        "improvement": str(raw.get("improvement", "")),
        "summary": str(raw.get("summary", "")),
    }


MOCK = {
    "situation": {"score": 2, "comment": "Хаана, ямар төсөл дээр болсныг тодорхой хэлсэн."},
    "task": {"score": 1, "comment": "Өөрийн үүргийг бүрэн тодорхой хэлээгүй."},
    "action": {"score": 2, "comment": "Өөрөө юу хийснээ дэлгэрэнгүй ярьсан."},
    "result": {"score": 0, "comment": "Үр дүнг огт дурдаагүй."},
    "improvement": "Төгсгөлд нь үр дүнг тоогоор хэлээрэй. Жишээ нь: 'хугацаанаасаа 2 өдрийн өмнө дуусгасан'.",
    "summary": "Сайн эхлэл. Үр дүнгээ нэмбэл бүрэн STAR хариулт болно.",
}


TRANSIENT_CODES = (429, 500, 503, 504)
RETRY_DELAYS_S = (1.0, 2.0)


def _is_transient(e: Exception) -> bool:
    """Gemini түр ачаалалтай (503 high demand), хурдны хязгаар (429) зэрэг дахин оролдож болох алдаа."""
    return getattr(e, "code", None) in TRANSIENT_CODES


def _with_retry(call, delays=RETRY_DELAYS_S):
    for delay in (*delays, None):
        try:
            return call()
        except Exception as e:
            if not _is_transient(e):
                raise
            if delay is None:
                raise RuntimeError("Gemini түр ачаалалтай байна. Хэсэг хүлээгээд дахин оролдоно уу.") from e
            time.sleep(delay)


def _generate_with_fallback(generate, delays=RETRY_DELAYS_S):
    """Үндсэн загвар (LLM_MODEL) дахин оролдлогын дараа ч ачаалалтай бол LLM_FALLBACK_MODEL руу шилжинэ."""
    models = [settings.llm_model]
    if settings.llm_fallback_model and settings.llm_fallback_model != settings.llm_model:
        models.append(settings.llm_fallback_model)
    error: RuntimeError | None = None
    for model in models:
        try:
            return _with_retry(lambda m=model: generate(m), delays)
        except RuntimeError as e:  # _with_retry: түр ачаалалтай гэж үзсэн алдаа
            error = e
    raise error  # type: ignore[misc]


def evaluate(question: str, answer: str) -> dict:
    if settings.use_mocks:
        return normalize(MOCK)
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY тохируулаагүй байна (.env).")

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=settings.gemini_api_key)
    def generate(model: str):
        return client.models.generate_content(
            model=model,
            contents=f"Асуулт: {question}\n\nХариулт: {answer}",
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
                response_schema=GeminiEvaluation,
                temperature=0.2,
            ),
        )

    resp = _generate_with_fallback(generate)
    parsed = resp.parsed
    if isinstance(parsed, GeminiEvaluation):
        return normalize(parsed.model_dump())
    try:
        return normalize(json.loads(resp.text))
    except (json.JSONDecodeError, TypeError) as e:
        raise RuntimeError(f"Gemini JSON буцаасангүй: {(resp.text or '')[:200]}") from e
