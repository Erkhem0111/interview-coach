"""WER, CER тооцно. STT болон TTS-ийн үнэлгээнд хоёуланд нь ашиглана.

  python scripts/score.py --ref test/metadata.csv --hyp hyp.csv

Хоёр файл хоёулаа "файл|бичвэр" мөртэй. Файлын нэрээр нь (замгүйгээр) тааруулна.
--keep_fillers өгөхгүй бол [ааа] зэрэг тэмдэглэгээг хасаж харьцуулна.
"""

import argparse
import os
import re
import sys


def load(path: str) -> dict[str, str]:
    out = {}
    with open(path, encoding="utf-8-sig") as f:
        for line in f:
            parts = line.rstrip("\n").split("|", 1)
            if len(parts) == 2 and parts[0] not in {"audio_file", "file"}:
                out[os.path.basename(parts[0])] = parts[1]
    return out


def normalize(text: str, keep_fillers: bool) -> str:
    text = text.lower()
    if not keep_fillers:
        text = re.sub(r"\[[^\]]*\]", " ", text)
    text = re.sub(r"[^\w\sөүё]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--ref", required=True)
    ap.add_argument("--hyp", required=True)
    ap.add_argument("--keep_fillers", action="store_true")
    a = ap.parse_args(argv)

    import jiwer

    ref, hyp = load(a.ref), load(a.hyp)
    keys = sorted(set(ref) & set(hyp))
    if not keys:
        sys.exit("Таарах файл олдсонгүй. Файлын нэрүүдээ шалгана уу.")
    missing = set(ref) - set(hyp)
    r = [normalize(ref[k], a.keep_fillers) for k in keys]
    h = [normalize(hyp[k], a.keep_fillers) for k in keys]
    pairs = [(x, y) for x, y in zip(r, h) if x]
    r, h = [p[0] for p in pairs], [p[1] for p in pairs]
    print(f"Бичлэг: {len(r)} (hyp-д байхгүй: {len(missing)})")
    print(f"WER: {100 * jiwer.wer(r, h):.2f}%")
    print(f"CER: {100 * jiwer.cer(r, h):.2f}%")


if __name__ == "__main__":
    main()
