"""CV шинжилгээ. Файлыг хадгалахгүй."""

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.models import User
from app.security import current_user
from app.services import cv_service

router = APIRouter()


@router.post("/cv/analyze")
def analyze_cv(file: UploadFile = File(...), user: User = Depends(current_user)):
    name = file.filename or ""
    if not name.lower().endswith(cv_service.ALLOWED):
        raise HTTPException(status_code=422, detail="Зөвхөн PDF, DOCX эсвэл TXT файл оруулна уу.")
    data = file.file.read(cv_service.MAX_BYTES + 1)
    if len(data) > cv_service.MAX_BYTES:
        raise HTTPException(status_code=413, detail="Файл 5MB-аас том байна.")
    try:
        text = cv_service.extract_text(name, data)
    except Exception as e:  # эвдэрсэн PDF/DOCX
        raise HTTPException(status_code=422, detail="Файлыг уншиж чадсангүй. Өөр файл оруулна уу.") from e
    if not text:
        raise HTTPException(status_code=422, detail="Файлаас текст олдсонгүй (скан хийсэн зураг байж магадгүй).")
    try:
        result = cv_service.analyze(text)
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"CV шинжилгээний алдаа: {e}") from e
    return {"name": name, "size": len(data), **result}
