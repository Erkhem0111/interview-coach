"""Хавтас дахь бүх бичлэгийг Whisper загвараар бичвэр болгож, hyp.csv гаргана.

  python scripts/transcribe.py --model Blgn94/whisper-small-mn-v3 --data_dir test/ --out hyp.csv

data_dir дотор metadata.csv байвал зөвхөн тэнд жагсаасан файлуудыг, үгүй бол бүх wav-ыг уншина.
"""

import argparse
import glob
import os


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--data_dir", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()

    import torch
    from transformers import pipeline

    meta = os.path.join(a.data_dir, "metadata.csv")
    if os.path.exists(meta):
        with open(meta, encoding="utf-8-sig") as f:
            files = [os.path.join(a.data_dir, ln.split("|", 1)[0]) for ln in f if "|" in ln and not ln.startswith("audio_file")]
    else:
        files = sorted(glob.glob(os.path.join(a.data_dir, "**", "*.wav"), recursive=True))

    pipe = pipeline("automatic-speech-recognition", model=a.model, device=0 if torch.cuda.is_available() else -1)
    gen = {"language": "mongolian", "task": "transcribe"}
    with open(a.out, "w", encoding="utf-8") as out:
        for i, path in enumerate(files, 1):
            text = pipe(path, chunk_length_s=30, generate_kwargs=gen)["text"].strip()
            out.write(f"{os.path.basename(path)}|{text}\n")
            print(f"[{i}/{len(files)}] {os.path.basename(path)}: {text[:60]}")
    print(f"✅ {a.out}")


if __name__ == "__main__":
    main()
