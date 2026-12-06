"""LLM: хариултыг STAR шалгуураар үнэлж, зөвлөгөө өгнө (Ollama дээрх Gemma)."""

import json

import httpx

from app.config import settings

CRITERIA = {
    "relevance": "Асуултад шууд хамааралтай юу",
    "structure": "STAR бүтэцтэй юу (Нөхцөл, Даалгавар, Үйлдэл, Үр дүн)",
    "specificity": "Тодорхой жишээ, тоо баримттай юу",
    "clarity": "Ойлгомжтой, товч уу",
}

SYSTEM_PROMPT = """Чи ярилцлагын туршлагатай HR мэргэжилтэн. Ажил горилогчийн хариултыг үнэлж, сайжруулах зөвлөгөө өгнө.
Шалгуур бүрийг 1-5 оноогоор үнэл:
{criteria}

Анхаар: хариулт яриагаар бичигдсэн тул зөв бичгийн алдаа, "ааа" гэх мэтийг үнэлгээнд бүү тооц.
Хүний зан чанар, сэтгэл хөдлөлийг бүү дүгнэ. Зөвхөн хариултын агуулгыг үнэл.
ЗӨВХӨН дараах JSON-оор, монголоор хариул:
{{"scores": {{"relevance": 1-5, "structure": 1-5, "specificity": 1-5, "clarity": 1-5}},
 "overall": 1-5,
 "strengths": ["..."],
 "improvements": ["..."],
 "summary": "1-2 өгүүлбэр"}}"""


def _clamp(v, lo=1, hi=5) -> int:
    try:
        return max(lo, min(hi, int(round(float(v)))))
    except (TypeError, ValueError):
        return lo


def _normalize(raw: dict) -> dict:
    scores = raw.get("scores", {}) or {}
    norm_scores = {k: _clamp(scores.get(k)) for k in CRITERIA}
    overall = raw.get("overall")
    return {
        "scores": norm_scores,
        "overall": _clamp(overall) if overall is not None else round(sum(norm_scores.values()) / len(norm_scores)),
        "strengths": [str(s) for s in (raw.get("strengths") or [])][:3],
        "improvements": [str(s) for s in (raw.get("improvements") or [])][:3],
        "summary": str(raw.get("summary", "")),
    }


def evaluate(question: str, answer: str) -> dict:
    if settings.use_mocks:
        return _normalize(
            {
                "scores": {"relevance": 4, "structure": 3, "specificity": 2, "clarity": 4},
                "overall": 3,
                "strengths": ["Асуултад шууд хариулсан"],
                "improvements": ["Үр дүнг тоогоор хэлээрэй (жишээ нь: борлуулалт 20% өссөн)"],
                "summary": "Сайн эхлэл. Тодорхой жишээ нэмбэл илүү итгэл төрүүлнэ.",
            }
        )

    criteria = "\n".join(f"- {k}: {v}" for k, v in CRITERIA.items())
    payload = {
        "model": settings.llm_model,
        "stream": False,
        "format": "json",
        "options": {"temperature": 0.2},
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT.format(criteria=criteria)},
            {"role": "user", "content": f"Асуулт: {question}\n\nХариулт: {answer}"},
        ],
    }
    r = httpx.post(f"{settings.ollama_url}/api/chat", json=payload, timeout=120)
    r.raise_for_status()
    content = r.json()["message"]["content"]
    try:
        return _normalize(json.loads(content))
    except json.JSONDecodeError as e:
        raise RuntimeError(f"LLM JSON буцаасангүй: {content[:200]}") from e
