#!/usr/bin/env bash
# MediaPipe-ийн загваруудыг backend/models/ руу татна. Repo-гийн үндсэн хавтаснаас ажиллуулна.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)/backend/models"
mkdir -p "$DIR"
BASE=https://storage.googleapis.com/mediapipe-models
curl -fL -o "$DIR/face_landmarker.task" "$BASE/face_landmarker/face_landmarker/float16/1/face_landmarker.task"
curl -fL -o "$DIR/pose_landmarker_lite.task" "$BASE/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
echo "✅ $DIR"
ls -la "$DIR"
