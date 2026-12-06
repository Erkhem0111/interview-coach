"""Шошготой кадраас биеийн хэлэмжийн ангилагч сургана (Гишүүн 3).

  pip install mediapipe opencv-python-headless scikit-learn joblib
  python train_classifier.py --frames data/frames --labels data/frames/labels.csv \
      --face_model backend/models/face_landmarker.task --pose_model backend/models/pose_landmarker_lite.task \
      --out backend/models/body_language.joblib

Шинж чанар: MediaPipe нүүрний 52 blendshape + толгойн 3 өнцөг + биеийн гол цэгүүд (мөрний төвөөс харьцангуй).
Шалгалт: ХҮНЭЭР хуваасан cross-validation (GroupKFold). Ингэвэл загвар шинэ хүн дээр хэр ажиллахыг харуулна.
"""

import argparse
import csv
import json
import math
import os

import numpy as np

LABELS = ["eye_contact", "posture_ok", "hand_face"]
POSE_IDX = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16]  # хамар, нүд, чих, мөр, тохой, бугуй


def head_angles(matrix) -> tuple[float, float, float]:
    r = np.asarray(matrix)[:3, :3]
    pitch = math.degrees(math.atan2(r[2, 1], r[2, 2]))
    yaw = math.degrees(math.atan2(-r[2, 0], math.hypot(r[2, 1], r[2, 2])))
    roll = math.degrees(math.atan2(r[1, 0], r[0, 0]))
    if pitch > 90:
        pitch -= 180
    elif pitch < -90:
        pitch += 180
    return yaw, pitch, roll


class FeatureExtractor:
    def __init__(self, face_model: str, pose_model: str | None):
        import mediapipe as mp
        from mediapipe.tasks.python import BaseOptions, vision

        self.mp = mp
        self.face = vision.FaceLandmarker.create_from_options(
            vision.FaceLandmarkerOptions(
                base_options=BaseOptions(model_asset_path=face_model),
                num_faces=1,
                output_face_blendshapes=True,
                output_facial_transformation_matrixes=True,
            )
        )
        self.pose = None
        if pose_model and os.path.exists(pose_model):
            self.pose = vision.PoseLandmarker.create_from_options(
                vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_path=pose_model), num_poses=1)
            )
        self.names: list[str] | None = None

    def __call__(self, image_path: str) -> np.ndarray | None:
        img = self.mp.Image.create_from_file(image_path)
        f = self.face.detect(img)
        if not f.face_landmarks:
            return None
        blend = {c.category_name: c.score for c in f.face_blendshapes[0]}
        names = sorted(blend)
        feats = [blend[n] for n in names] + list(head_angles(f.facial_transformation_matrixes[0]))
        names = [f"bs_{n}" for n in names] + ["yaw", "pitch", "roll"]

        if self.pose is not None:
            p = self.pose.detect(img)
            if p.pose_landmarks:
                lm = p.pose_landmarks[0]
                cx, cy = (lm[11].x + lm[12].x) / 2, (lm[11].y + lm[12].y) / 2
                scale = math.hypot(lm[11].x - lm[12].x, lm[11].y - lm[12].y) or 1e-6
                for i in POSE_IDX:
                    feats += [(lm[i].x - cx) / scale, (lm[i].y - cy) / scale, lm[i].visibility]
                feats.append(math.degrees(math.atan2(lm[12].y - lm[11].y, lm[12].x - lm[11].x)))  # мөрний хазайлт
            else:
                feats += [0.0] * (len(POSE_IDX) * 3 + 1)
            names += [f"pose{i}_{c}" for i in POSE_IDX for c in ("x", "y", "vis")] + ["shoulder_tilt"]
        self.names = names
        return np.array(feats, dtype=np.float32)


def train_eval(X: np.ndarray, y: np.ndarray, groups: np.ndarray, label: str):
    """Хүнээр хуваасан CV-ээр 2 загварыг харьцуулж, сайныг нь бүх өгөгдлөөр сургаж буцаана."""
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import accuracy_score, f1_score
    from sklearn.model_selection import GroupKFold
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler

    models = {
        "logreg": lambda: make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000, class_weight="balanced")),
        "random_forest": lambda: RandomForestClassifier(n_estimators=300, class_weight="balanced", random_state=0),
    }
    n_splits = min(5, len(set(groups)))
    if n_splits < 2:
        raise SystemExit("Хамгийн багадаа 2 өөр хүний шошготой кадр хэрэгтэй.")
    results = {}
    for name, make in models.items():
        preds = np.zeros_like(y)
        for tr, te in GroupKFold(n_splits=n_splits).split(X, y, groups):
            m = make().fit(X[tr], y[tr])
            preds[te] = m.predict(X[te])
        results[name] = {"accuracy": accuracy_score(y, preds), "f1": f1_score(y, preds, average="macro")}
        print(f"  {label:12s} {name:14s} accuracy={results[name]['accuracy']:.3f}  F1={results[name]['f1']:.3f}")
    majority = max(np.mean(y), 1 - np.mean(y))
    print(f"  {label:12s} {'(үргэлж олонх)':14s} accuracy={majority:.3f}  ← үүнээс давах ёстой")
    best = max(results, key=lambda k: results[k]["f1"])
    return models[best]().fit(X, y), best, results


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--frames", required=True)
    ap.add_argument("--labels", required=True)
    ap.add_argument("--face_model", required=True)
    ap.add_argument("--pose_model", default="")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()

    import joblib

    with open(a.labels, encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    ext = FeatureExtractor(a.face_model, a.pose_model)

    feats, kept = [], []
    for r in rows:
        v = ext(os.path.join(a.frames, r["frame"]))
        if v is not None:
            feats.append(v)
            kept.append(r)
    print(f"Нүүр олдсон кадр: {len(kept)}/{len(rows)}")
    X_all = np.stack(feats)
    groups_all = np.array([r["participant"] for r in kept])

    bundle = {"feature_names": ext.names, "models": {}, "cv": {}}
    for label in LABELS:
        mask = np.array([r[label] in {"0", "1"} for r in kept])
        if mask.sum() < 20:
            print(f"  {label}: шошго хангалтгүй ({mask.sum()}), алгаслаа")
            continue
        y = np.array([int(r[label]) for r, m in zip(kept, mask) if m])
        model, best, res = train_eval(X_all[mask], y, groups_all[mask], label)
        bundle["models"][label] = model
        bundle["cv"][label] = {"best": best, **res}

    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    joblib.dump(bundle, a.out)
    with open(os.path.splitext(a.out)[0] + "_cv.json", "w", encoding="utf-8") as f:
        json.dump(bundle["cv"], f, ensure_ascii=False, indent=2)
    print(f"✅ {a.out}")


if __name__ == "__main__":
    main()
