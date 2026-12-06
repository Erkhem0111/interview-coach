"""Биеийн хэлэмж: видеоноос нүд харсан хувь, толгойн хөдөлгөөн, инээмсэглэлийг тооцно.

MediaPipe Face Landmarker (Tasks API) ашиглана. Загварын файлыг scripts/download_models.sh-ээр татна.

ЭНЭ БОЛ ЭХНИЙ ДҮРЭМД СУУРИЛСАН ХУВИЛБАР.
Гишүүн 3: өөрсдийн шошготой кадраар ангилагч сургаж, `_is_eye_contact`-ийг солино.
Доорх босго утгууд (YAW_MAX гэх мэт) нь таамаг — шошготой өгөгдлөөр тааруулна.
"""

import math
import shutil
import subprocess
import tempfile
from functools import lru_cache
from pathlib import Path

import numpy as np

from app.config import settings

YAW_MAX = 20.0  # градус
PITCH_MAX = 20.0
GAZE_MAX = 0.55  # eyeLook* blendshape-ийн дээд утга
SMILE_MIN = 0.4


@lru_cache(maxsize=1)
def _landmarker():
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision

    path = Path(settings.face_model_path)
    if not path.exists():
        raise RuntimeError(f"{path} олдсонгүй. scripts/download_models.sh-ийг ажиллуулна уу.")
    opts = vision.FaceLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(path)),
        running_mode=vision.RunningMode.IMAGE,
        num_faces=1,
        output_face_blendshapes=True,
        output_facial_transformation_matrixes=True,
    )
    return mp, vision.FaceLandmarker.create_from_options(opts)


def head_angles(matrix: np.ndarray) -> tuple[float, float]:
    """4x4 хувиргалтын матрицаас (yaw, pitch)-ийг градусаар гаргана."""
    r = np.asarray(matrix)[:3, :3]
    pitch = math.degrees(math.atan2(r[2, 1], r[2, 2]))
    yaw = math.degrees(math.atan2(-r[2, 0], math.hypot(r[2, 1], r[2, 2])))
    # Камер руу харахад pitch ~0 эсвэл ~±180 гарч болно. -90..90 болгож хэвийн болгоно.
    if pitch > 90:
        pitch -= 180
    elif pitch < -90:
        pitch += 180
    return yaw, pitch


def _is_eye_contact(yaw: float, pitch: float, blend: dict) -> bool:
    gaze = max(
        blend.get(k, 0.0)
        for k in (
            "eyeLookOutLeft", "eyeLookOutRight", "eyeLookInLeft", "eyeLookInRight",
            "eyeLookUpLeft", "eyeLookUpRight", "eyeLookDownLeft", "eyeLookDownRight",
        )
    )
    return abs(yaw) <= YAW_MAX and abs(pitch) <= PITCH_MAX and gaze <= GAZE_MAX


def _frames(video_path: str, fps: float):
    """ffmpeg-ээр видеог тогтмол fps-тэй mp4 болгоод OpenCV-оор кадр уншина."""
    import cv2

    if shutil.which("ffmpeg") is None:
        raise RuntimeError("ffmpeg олдсонгүй.")
    tmp = Path(tempfile.mkstemp(suffix=".mp4")[1])
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", video_path, "-vf", f"fps={fps}", "-an", "-pix_fmt", "yuv420p", str(tmp)],
        check=True,
    )
    cap = cv2.VideoCapture(str(tmp))
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            yield cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    finally:
        cap.release()
        tmp.unlink(missing_ok=True)


def summarize(per_frame: list[dict]) -> dict:
    total = len(per_frame)
    faces = [f for f in per_frame if f["face"]]
    if not total:
        return {"frames": 0, "face_visible_pct": 0.0, "eye_contact_pct": 0.0, "smile_pct": 0.0, "head_movement_deg": 0.0}
    yaws = np.array([f["yaw"] for f in faces]) if faces else np.zeros(1)
    pitches = np.array([f["pitch"] for f in faces]) if faces else np.zeros(1)
    return {
        "frames": total,
        "face_visible_pct": round(100 * len(faces) / total, 1),
        "eye_contact_pct": round(100 * sum(f["eye_contact"] for f in faces) / total, 1),
        "smile_pct": round(100 * sum(f["smile"] for f in faces) / total, 1),
        "head_movement_deg": round(float(np.std(yaws) + np.std(pitches)), 1),
    }


def analyze(video_path: str) -> dict:
    if settings.use_mocks:
        return {"frames": 60, "face_visible_pct": 98.3, "eye_contact_pct": 71.7, "smile_pct": 15.0, "head_movement_deg": 6.2}

    mp, landmarker = _landmarker()
    per_frame = []
    for rgb in _frames(video_path, settings.video_fps):
        res = landmarker.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb)))
        if not res.face_landmarks:
            per_frame.append({"face": False})
            continue
        blend = {c.category_name: c.score for c in res.face_blendshapes[0]}
        yaw, pitch = head_angles(res.facial_transformation_matrixes[0])
        smile = (blend.get("mouthSmileLeft", 0) + blend.get("mouthSmileRight", 0)) / 2
        per_frame.append(
            {
                "face": True,
                "yaw": yaw,
                "pitch": pitch,
                "eye_contact": _is_eye_contact(yaw, pitch, blend),
                "smile": smile >= SMILE_MIN,
            }
        )
    return summarize(per_frame)
