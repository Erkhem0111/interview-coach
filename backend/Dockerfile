# Backend (FastAPI + Whisper + MMS-TTS). GPU-гүй (CPU) сервер дээр ажиллана.
FROM python:3.11-slim

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 \
    HF_HOME=/data/hf
# HF_HOME: Hugging Face загваруудыг татаж хадгалах газар. Railway дээр /data-д Volume холбовол deploy бүрт дахин татахгүй.

COPY requirements.txt requirements-ml.txt ./
# CPU-only torch (CUDA-гүй): image жижиг, суулгалт хурдан. torchaudio-г хамт суулгахгүй бол silero-vad PyPI-ийн том хувилбарыг татна.
RUN pip install torch torchaudio --index-url https://download.pytorch.org/whl/cpu \
    && pip install -r requirements-ml.txt

COPY app ./app

EXPOSE 8000
# Railway зэрэг платформ PORT өгдөг
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
