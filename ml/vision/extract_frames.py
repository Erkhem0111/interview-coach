"""Бичлэг бүрээс 2 секунд тутамд нэг кадр гаргаж, шошголох CSV загвар үүсгэнэ (Гишүүн 3).

  python extract_frames.py --videos data/raw --out data/frames --every 2

data/raw/P07/Q03.webm → data/frames/P07_Q03_0001.jpg ...
data/frames/labels.csv: frame,participant,eye_contact,posture_ok,hand_face
Баганыг 1 (тийм) / 0 (үгүй) гэж бөглөнө. Эргэлзээтэй бол хоосон үлдээнэ.
"""

import argparse
import csv
import glob
import os
import subprocess

VIDEO_EXT = (".mp4", ".webm", ".mov", ".mkv")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--videos", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--every", type=float, default=2.0, help="хэдэн секунд тутамд")
    a = ap.parse_args()

    os.makedirs(a.out, exist_ok=True)
    rows = []
    videos = sorted(p for p in glob.glob(os.path.join(a.videos, "**", "*"), recursive=True) if p.lower().endswith(VIDEO_EXT))
    for path in videos:
        participant = os.path.basename(os.path.dirname(path))
        stem = f"{participant}_{os.path.splitext(os.path.basename(path))[0]}"
        pattern = os.path.join(a.out, f"{stem}_%04d.jpg")
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-vf", f"fps=1/{a.every},scale=640:-2", "-q:v", "3", pattern],
            check=True,
        )
        for f in sorted(glob.glob(os.path.join(a.out, f"{stem}_*.jpg"))):
            rows.append({"frame": os.path.basename(f), "participant": participant, "eye_contact": "", "posture_ok": "", "hand_face": ""})
        print(f"{path}: OK")

    labels = os.path.join(a.out, "labels.csv")
    with open(labels, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["frame", "participant", "eye_contact", "posture_ok", "hand_face"])
        w.writeheader()
        w.writerows(rows)
    print(f"✅ {len(rows)} кадр. Шошголох файл: {labels}")


if __name__ == "__main__":
    main()
