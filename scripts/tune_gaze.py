"""Харцын дүрмийн ("камер руу харсан хугацааны хувь") босгыг /lab/gaze-ийн CSV дээр тааруулж, нарийвчлалыг хэмжинэ.

  python scripts/tune_gaze.py data/gaze
  python scripts/tune_gaze.py data/gaze --out data/gaze/report.md
  python scripts/tune_gaze.py data/gaze --positive camera,camera_talk,screen

Дүрэм (frontend/src/lib/bodyLanguage.ts-тай ИЖИЛ):
  нүд аньсан       = blink >= BLINK                                        → тухайн кадрыг тооцохгүй
  камер руу харсан = нүүр олдсон БА |yaw| <= YAW БА |pitch| <= PITCH БА gaze <= GAZE
  хувь             = камер руу харсан кадр / (бүх кадр − нүд аньсан кадр)

Үнэлгээ: заавар бүрийн (~6 сек) хэсэгт дээрх хувийг тооцно. Камер руу харах ёстой хэсэгт 100%, бусад хэсэгт 0% бол төгс.
Оноо (balanced accuracy) = (эерэг хэсгүүдийн дундаж хувь + (100 − сөрөг хэсгүүдийн дундаж хувь)) / 2.
Шинэ хүн дээр хэр ажиллахыг хүнээр хуваасан шалгалтаар (leave-one-participant-out) хэмжинэ:
нэг хүнийг гаргаж бусдаар нь тааруулаад, гаргасан хүн дээр шалгана. Бүх хүнээр давтана.
"""

import argparse
import csv
import glob
import os
import sys
import warnings
from itertools import product

import numpy as np

BASELINE = {"yaw": 20.0, "pitch": 20.0, "gaze": 0.55, "blink": float("inf")}  # одоогийн таамаг утга
GRID = {
    "yaw": np.arange(8.0, 41.0, 2.0),
    "pitch": np.arange(8.0, 41.0, 2.0),
    "gaze": np.round(np.arange(0.30, 0.951, 0.05), 2),
    "blink": np.array([0.4, 0.5, 0.6, np.inf]),
}
KEYS = ("yaw", "pitch", "gaze", "blink")
REQUIRED = {"participant", "round", "segment", "target", "face", "yaw", "pitch", "gaze", "blink"}


def expand(paths: list[str]) -> list[str]:
    """Хавтас, glob (*.csv) эсвэл файлын нэрийг жагсаалт болгоно. Windows-ийн cmd glob-ыг өөрөө задалдаггүй."""
    files: list[str] = []
    for p in paths:
        if os.path.isdir(p):
            files += sorted(glob.glob(os.path.join(p, "*.csv")))
        else:
            files += sorted(glob.glob(p)) or [p]
    return files


def load(files: list[str]) -> list[dict]:
    rows: list[dict] = []
    for f in files:
        with open(f, encoding="utf-8-sig", newline="") as fh:
            reader = csv.DictReader(fh)
            missing = REQUIRED - set(reader.fieldnames or [])
            if missing:
                sys.exit(f"{f}: дутуу багана {sorted(missing)}. /lab/gaze-ийн CSV мөн үү?")
            rows += list(reader)
    return rows


class Data:
    """Кадр бүрийн тоонууд numpy массиваар. Хэсэг (segment) = нэг хүний нэг тойргийн нэг заавар."""

    def __init__(self, rows: list[dict], positive: set[str]):
        def col(name: str) -> np.ndarray:
            return np.array([float(r[name]) if r[name] not in ("", None) else np.nan for r in rows])

        self.face = np.array([r["face"] == "1" for r in rows])
        self.yaw = np.abs(col("yaw"))
        self.pitch = np.abs(col("pitch"))
        self.gaze = col("gaze")
        self.blink = col("blink")

        keys = [(r["participant"], r["round"], r["segment"]) for r in rows]
        index = {k: i for i, k in enumerate(dict.fromkeys(keys))}
        self.seg = np.array([index[k] for k in keys])
        self.n_seg = len(index)
        target = [""] * self.n_seg
        participant = [""] * self.n_seg
        for k, r in zip(keys, rows):
            target[index[k]] = r["target"]
            participant[index[k]] = r["participant"]
        self.seg_target = np.array(target)
        self.seg_participant = np.array(participant)
        self.seg_positive = np.isin(self.seg_target, sorted(positive))
        self.participants = sorted(set(participant))


def seg_percentages(d: Data, th: dict) -> np.ndarray:
    """Хэсэг бүрийн "камер руу харсан" хувь (0–100). bodyLanguage.ts-ийн summarize()-тэй ижил тооцоо."""
    with np.errstate(invalid="ignore"):
        blink = d.face & (d.blink >= th["blink"])
        contact = d.face & ~blink & (d.yaw <= th["yaw"]) & (d.pitch <= th["pitch"]) & (d.gaze <= th["gaze"])
    judged = np.bincount(d.seg, weights=~blink, minlength=d.n_seg)
    hits = np.bincount(d.seg, weights=contact, minlength=d.n_seg)
    with np.errstate(invalid="ignore", divide="ignore"):
        return np.where(judged > 0, 100.0 * hits / judged, np.nan)


def scores(pct: np.ndarray, positive: np.ndarray, sel: np.ndarray) -> np.ndarray:
    """pct: (хослол, хэсэг) эсвэл (хэсэг,). sel-ээр сонгосон хэсгүүд дээрх balanced accuracy."""
    pct = np.atleast_2d(pct)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)  # хоосон хэсгийн nanmean
        pos = np.nanmean(pct[:, sel & positive], axis=1)
        neg = np.nanmean(pct[:, sel & ~positive], axis=1)
    return (pos + (100.0 - neg)) / 2.0


def all_percentages(d: Data) -> tuple[list[dict], np.ndarray]:
    """Торын бүх хослолын хувь: (хослол, хэсэг) матриц."""
    combos = [dict(zip(KEYS, map(float, c))) for c in product(*(GRID[k] for k in KEYS))]
    pct = np.empty((len(combos), d.n_seg))
    for i, th in enumerate(combos):
        pct[i] = seg_percentages(d, th)
    return combos, pct


def pick(combos: list[dict], s: np.ndarray) -> int:
    """Хамгийн өндөр оноотой хослол. Тэнцвэл тэнцсэн бүсийн голд ойр нэгийг сонгоно (захын утгаас зайлсхийнэ)."""
    best = np.nanmax(s)
    tied = np.flatnonzero(s >= best - 1e-9)
    if len(tied) == 1:
        return int(tied[0])
    pos = np.array([[list(GRID[k]).index(combos[i][k]) for k in KEYS] for i in tied], dtype=float)
    center = pos.mean(axis=0)
    return int(tied[np.argmin(((pos - center) ** 2).sum(axis=1))])


def fmt_th(th: dict) -> str:
    blink = "шүүхгүй" if np.isinf(th["blink"]) else f"{th['blink']:g}"
    return f"{th['yaw']:g}° / {th['pitch']:g}° / {th['gaze']:g} / {blink}"


def ts_line(th: dict) -> str:
    blink = "Infinity" if np.isinf(th["blink"]) else f"{th['blink']:g}"
    return f"export const THRESHOLDS: Thresholds = {{ yaw: {th['yaw']:g}, pitch: {th['pitch']:g}, gaze: {th['gaze']:g}, blink: {blink} }};"


def mean_sd(xs: list[float]) -> str:
    xs = [x for x in xs if not np.isnan(x)]
    if not xs:
        return "—"
    return f"{np.mean(xs):.1f}% (± {np.std(xs):.1f}, хамгийн муу {np.min(xs):.1f}%)"


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("paths", nargs="+", help="CSV файл, хавтас эсвэл glob (data/gaze/*.csv)")
    ap.add_argument("--positive", default="camera,camera_talk", help="камер руу харсан гэж тооцох зааврууд")
    ap.add_argument("--ignore", default="", help="үнэлгээнд оруулахгүй зааврууд, жишээ нь screen")
    ap.add_argument("--out", help="тайланг markdown файлд бас бичнэ")
    args = ap.parse_args()

    files = expand(args.paths)
    rows = load(files)
    ignore = {t for t in args.ignore.split(",") if t}
    rows = [r for r in rows if r["target"] not in ignore]
    if not rows:
        sys.exit("Өгөгдөл олдсонгүй.")
    positive = {t for t in args.positive.split(",") if t}
    d = Data(rows, positive)
    if not d.seg_positive.any() or d.seg_positive.all():
        sys.exit("Эерэг, сөрөг хэсэг хоёулаа хэрэгтэй (--positive-ийг шалгана уу).")

    everything = np.ones(d.n_seg, dtype=bool)
    base_pct = seg_percentages(d, BASELINE)
    combos, pct = all_percentages(d)
    best = combos[pick(combos, scores(pct, d.seg_positive, everything))]
    best_pct = seg_percentages(d, best)

    # Хүнээр хуваасан шалгалт: бусдаар тааруулж, гаргасан хүн дээр шалгана
    base_lopo, tuned_lopo, fold_th = [], [], []
    if len(d.participants) >= 2:
        for p in d.participants:
            test = d.seg_participant == p
            i = pick(combos, scores(pct, d.seg_positive, ~test))
            fold_th.append(combos[i])
            tuned_lopo.append(float(scores(pct[i], d.seg_positive, test)[0]))
            base_lopo.append(float(scores(base_pct, d.seg_positive, test)[0]))

    out: list[str] = []
    out.append("# Харцын дүрмийн үнэлгээ\n")
    out.append(
        f"Өгөгдөл: {len(d.participants)} оролцогч, {d.n_seg} хэсэг, {len(rows):,} кадр "
        f"(нүүр олдсон {100 * d.face.mean():.1f}%). Файл: {len(files)}."
    )
    out.append(f"Камер руу харсан гэж тооцох заавар: {', '.join(sorted(positive))}."
               + (f" Хассан: {', '.join(sorted(ignore))}." if ignore else "") + "\n")
    out.append("| | Босго (yaw / pitch / gaze / нүд аньсан) | Оноо, бүх өгөгдөл | Оноо, шинэ хүн дээр (хүнээр хуваасан) |")
    out.append("| --- | --- | --- | --- |")
    out.append(f"| Одоогийн таамаг | {fmt_th(BASELINE)} | {scores(base_pct, d.seg_positive, everything)[0]:.1f}% | {mean_sd(base_lopo)} |")
    out.append(f"| Тааруулсан | {fmt_th(best)} | {scores(best_pct, d.seg_positive, everything)[0]:.1f}% | {mean_sd(tuned_lopo)} |")
    if not tuned_lopo:
        out.append("\nХүнээр хуваасан шалгалтад 2-оос олон оролцогч хэрэгтэй.")
    out.append("\nЗаавар тус бүрт \"камер руу харсан\" гэж тооцсон дундаж хувь (камер мөрүүд өндөр, бусад нь бага байх ёстой):\n")
    out.append("| Заавар | Хэсэг | Одоогийн | Тааруулсан |")
    out.append("| --- | --- | --- | --- |")
    for t in dict.fromkeys(d.seg_target):
        m = d.seg_target == t
        mark = " (камер)" if t in positive else ""
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", RuntimeWarning)
            out.append(f"| {t}{mark} | {m.sum()} | {np.nanmean(base_pct[m]):.0f}% | {np.nanmean(best_pct[m]):.0f}% |")
    if fold_th:
        out.append("\nХүнээр хуваасан шалгалтын давталт бүрт сонгогдсон босго (их ялгаатай бол өгөгдөл хангалтгүй):\n")
        for p, th in zip(d.participants, fold_th):
            out.append(f"- {p} гаргасан: {fmt_th(th)}")
    out.append("\n`frontend/src/lib/bodyLanguage.ts`-д хуулах:\n")
    out.append("```ts\n" + ts_line(best) + "\n```")

    text = "\n".join(out)
    print(text)
    if args.out:
        with open(args.out, "w", encoding="utf-8") as fh:
            fh.write(text + "\n")
        print(f"\nТайлан: {args.out}")


if __name__ == "__main__":
    main()
