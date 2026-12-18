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
    strength: str = Field(description="Хариултад аль хэсэг нь сайн байсныг иш татаж 1 өгүүлбэрээр, монголоор")
    improvement: str = Field(description="Хамгийн чухал 1 тодорхой сайжруулах зөвлөмж, монголоор")
    example_answer: str = Field(description="Горилогчийн ӨӨРИЙН баримтаар сайжруулсан жишээ хариулт, 3-5 өгүүлбэр, монголоор")
    follow_up: str = Field(description="Ярилцлагын дараагийн магадлалтай 1 нэмэлт асуулт, монголоор")
    summary: str = Field(description="Ерөнхий дүгнэлт, 1-2 өгүүлбэр, монголоор")


SYSTEM_PROMPT = """Чи ажлын ярилцлагын туршлагатай HR мэргэжилтэн. Ажил горилогчийн хариултыг STAR аргаар, доорх ТОДОРХОЙ ШАЛГУУРААР үнэлнэ.
Үнэлгээг зөвхөн хариултад бичигдсэн, ажиглагдаж болох баримтад тулгуурла. Таамаглаж, сайн санаагаар нөхөж болохгүй.

Хэсэг бүрт 0, 1, 2 оноо өг:

situation (Нөхцөл байдал)
  0 = нэг тодорхой тохиолдол дурдаагүй, зөвхөн ерөнхий мэдэгдэл ("би багаар сайн ажилладаг")
  1 = тохиолдлыг дурдсан боловч хаана, хэзээ, ямар төсөл гэдэг нь тодорхойгүй
  2 = нэг тодорхой тохиолдол: хаана, хэзээ эсвэл ямар төсөл дээр болсныг хэлсэн
task (Даалгавар)
  0 = өөрт ногдсон үүргийг хэлээгүй, эсвэл зөвхөн багийн зорилгыг хэлсэн ("бид төслөө хийх ёстой байсан")
  1 = өөрийн үүргийг хэлсэн боловч шаардлага, хугацаа, хязгаарлалтыг хэлээгүй
  2 = өөрийн үүрэг БА шаардлага, хугацаа, хязгаарлалтын аль нэгийг тодорхой хэлсэн
action (Үйлдэл)
  0 = юу хийснээ хэлээгүй, зөвхөн ерөнхий хүчин чармайлт ("хичээсэн", "ажилласан"), эсвэл зөвхөн "бид" гэж багийн нэрээр ярьсан
  1 = өөрөө хийсэн 1 тодорхой үйлдлийг хэлсэн
  2 = өөрөө хийсэн 2-оос олон тодорхой үйлдлийг хэлсэн, мөн яагаад тэгснийг тайлбарласан
result (Үр дүн)
  0 = үр дүнг хэлээгүй, эсвэл зөвхөн ерөнхий үг ("сайн болсон", "амжилттай болсон")
  1 = тодорхой үр дүнг хэлсэн боловч хэмжигдэхүйц биш
  2 = хэмжигдэхүйц үр дүн (тоо, хугацаа, оноо) эсвэл ямар сургамж авснаа хэлсэн

Дүрэм:
- STAR-ийн бүх хэсэг байгаа ч агуулга нь ерөнхий, жишээгүй бол 2 бүү өг. Бүрэн байх нь сайн байх гэсэн үг биш.
- Хариулт асуултад хамааралгүй, хоосон, эсвэл утгагүй бол бүх хэсэг 0.
- Хариулт яриаг бичвэр болгосон (Whisper) тул зөв бичгийн болон үг таньсан алдааг бүү тооц. Утга нь тодорхойгүй хэсгийг сайн санаагаар тайлбарлаж оноо бүү өг.
- Харц, ярианы хурд, өнгө аяс, итгэл, зан чанар, сэтгэл хөдлөлийг бүү дүгнэ. Зөвхөн хариултын агуулгыг үнэл.
- comment: оноог зөвтгөх баримтыг хариултаас шууд иш татаж 1 өгүүлбэрээр бич. Оноо 0 бол юу дутуу байгааг хэл.
- Санал хүсэлт нь ХАРИУЛТЫН ТУХАЙ байна (хүний тухай биш). "Чи ...", "та сул" гэж бүү бич. "Хариултад ... дутуу байна" гэж бич.
- strength: хариултын аль хэсэг нь сайн байсныг иш татаж 1 өгүүлбэрээр хэл. Сайн зүйл огт байхгүй бол асуултад хариулах гэж оролдсоныг л хэл, хоосон магтаал бүү бич.
- improvement: хамгийн чухал ЗӨВХӨН 1 зөвлөмж (хамгийн бага оноотой хэсэгт). Жишээ өгүүлбэрээр харуул.
- example_answer: горилогчийн хэлсэн баримтаар, STAR дарааллаар 3-5 өгүүлбэрт бичсэн жишээ хариулт. Хариултад байхгүй баримтыг (тоо, нэр, хугацаа, үр дүн) ЗОХИОХГҮЙ. Дутуу зүйлийг [хэдэн хүн], [хэдэн хувь] гэх мэт хаалттай орон зайгаар үлдээ. Хариулт хоосон/хамааралгүй бол асуултад хэрхэн хариулах загварыг ерөнхий бүтцээр бич.
- follow_up: интервьюер дараа нь асуух магадлалтай 1 асуулт (жишээ нь дутуу үлдсэн хэсгийг гүнзгийрүүлсэн).
- summary: 1-2 өгүүлбэр.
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
        "strength": str(raw.get("strength", "")),
        "improvement": str(raw.get("improvement", "")),
        "example_answer": str(raw.get("example_answer", "")),
        "follow_up": str(raw.get("follow_up", "")),
        "summary": str(raw.get("summary", "")),
    }


MOCK = {
    "situation": {"score": 2, "comment": "Хаана, ямар төсөл дээр болсныг тодорхой хэлсэн."},
    "task": {"score": 1, "comment": "Өөрийн үүргийг бүрэн тодорхой хэлээгүй."},
    "action": {"score": 2, "comment": "Өөрөө юу хийснээ дэлгэрэнгүй ярьсан."},
    "result": {"score": 0, "comment": "Үр дүнг огт дурдаагүй."},
    "strength": "\"Өөрөө хариуцаж хийсэн\" гэж үүргээ тодорхой хэлсэн нь сайн.",
    "example_answer": "Өнгөрсөн жил [төслийн нэр] дээр баг хуваарилагдсан. Миний үүрэг [үүрэг] байсан. Би [үйлдэл 1], [үйлдэл 2] гэж хийсэн. Үр дүнд нь [хэдэн хувь/хэдэн өдөр] сайжирсан.",
    "follow_up": "Тэр үед хамгийн хэцүү байсан зүйл юу байв, яаж даван туулсан бэ?",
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


def make_client():
    """Gemini client. Timeout-гүй бол сүлжээ гацахад thread хязгааргүй хүлээнэ."""
    from google import genai
    from google.genai import types

    return genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=settings.llm_timeout_s * 1000),  # миллисекунд
    )


def evaluate(question: str, answer: str) -> dict:
    if settings.use_mocks:
        return normalize(MOCK)
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY тохируулаагүй байна (.env).")

    from google.genai import types

    client = make_client()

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
