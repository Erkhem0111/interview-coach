// Биеийн хэлэмжийг browser дотор MediaPipe Face Landmarker-аар тооцно.
// Видео сервер рүү ИЛГЭЭГДЭХГҮЙ: зөвхөн доорх тоонууд backend руу явна.
//
// Багшийн зааврын дагуу ангилагч сургахгүй. Толгойн эргэлт (facialTransformationMatrixes → yaw/pitch)
// болон нүдний харц (faceBlendshapes → eyeLook*)-аас "камер руу харсан хугацааны хувь"-ийг энгийн дүрмээр тооцно.
// Босгыг /lab/gaze хэрэгслээр цуглуулсан өгөгдөл дээр scripts/tune_gaze.py-аар тааруулна (docs/gaze_protocol.md).
// Дүрмийг өөрчилбөл scripts/tune_gaze.py-ийн seg_percentages()-ийг ИЖИЛ болгоно.

import type { FaceLandmarker } from "@mediapipe/tasks-vision";

export type Thresholds = {
  yaw: number; // толгой хажуу тийш эргэсэн өнцгийн дээд хязгаар, градус
  pitch: number; // толгой дээш/доош эргэсэн өнцгийн дээд хязгаар, градус
  gaze: number; // eyeLook* blendshape-ийн хамгийн их утгын дээд хязгаар (0–1)
  blink: number; // eyeBlink-ийн дундаж үүнээс их бол нүд аньсан: тухайн кадрыг тооцохгүй. Infinity = шүүхгүй
};

// Таамаг утга (өгөгдөлгүйгээр тавьсан). scripts/tune_gaze.py-ийн санал болгосон утгаар солино.
export const THRESHOLDS: Thresholds = { yaw: 20, pitch: 20, gaze: 0.55, blink: Infinity };

const MEDIAPIPE_VERSION = "1.3.0"; // package.json-ийн @mediapipe/tasks-vision хувилбартай ижил байлга
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export type BodyLanguage = {
  frames: number;
  face_visible_pct: number;
  eye_contact_pct: number;
  head_movement_deg: number;
};

/** Нэг кадрын түүхий тоонууд. /lab/gaze хэрэгсэл эдгээрийг CSV-д бичнэ. */
export type FaceFeatures = {
  yaw: number;
  pitch: number;
  gaze: number; // eyeLook*-ийн хамгийн их утга
  blink: number; // eyeBlinkLeft, eyeBlinkRight-ийн дундаж
  blend: Record<string, number>;
};

export type FrameObservation =
  | { face: false }
  | { face: true; blink: true }
  | { face: true; blink: false; yaw: number; pitch: number; eyeContact: boolean };

type OpenEyes = Extract<FrameObservation, { blink: false }>;

export const GAZE_KEYS = [
  "eyeLookOutLeft",
  "eyeLookOutRight",
  "eyeLookInLeft",
  "eyeLookInRight",
  "eyeLookUpLeft",
  "eyeLookUpRight",
  "eyeLookDownLeft",
  "eyeLookDownRight",
] as const;
export const BLINK_KEYS = ["eyeBlinkLeft", "eyeBlinkRight"] as const;

/** 4x4 хувиргалтын матрицаас (yaw, pitch)-ийг градусаар гаргана. MediaPipe JS нь column-major дараалалтай. */
export function headAngles(data: number[]): { yaw: number; pitch: number } {
  const r = (i: number, j: number) => data[j * 4 + i];
  const deg = 180 / Math.PI;
  let pitch = Math.atan2(r(2, 1), r(2, 2)) * deg;
  const yaw = Math.atan2(-r(2, 0), Math.hypot(r(2, 1), r(2, 2))) * deg;
  if (pitch > 90) pitch -= 180;
  else if (pitch < -90) pitch += 180;
  return { yaw, pitch };
}

export function gazeScore(blend: Record<string, number>): number {
  return Math.max(...GAZE_KEYS.map((k) => blend[k] ?? 0));
}

export function blinkScore(blend: Record<string, number>): number {
  return ((blend.eyeBlinkLeft ?? 0) + (blend.eyeBlinkRight ?? 0)) / 2;
}

/** Дүрэм: толгой камер руу чиглэсэн, нүд аль нэг тийш хэт хазайгаагүй бол "камер руу харсан". */
export function isEyeContact(f: Pick<FaceFeatures, "yaw" | "pitch" | "gaze">, th: Thresholds = THRESHOLDS): boolean {
  return Math.abs(f.yaw) <= th.yaw && Math.abs(f.pitch) <= th.pitch && f.gaze <= th.gaze;
}

export function classify(f: FaceFeatures | null, th: Thresholds = THRESHOLDS): FrameObservation {
  if (!f) return { face: false };
  if (f.blink >= th.blink) return { face: true, blink: true };
  return { face: true, blink: false, yaw: f.yaw, pitch: f.pitch, eyeContact: isEyeContact(f, th) };
}

function std(xs: number[]): number {
  if (xs.length === 0) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/**
 * eye_contact_pct = камер руу харсан кадр / (бүх кадр − нүд аньсан кадр).
 * Нүүр олдоогүй кадр "харсангүй" гэж тооцогдоно. Камер унтраалттай үеийн кадр энд ирдэггүй.
 */
export function summarize(obs: FrameObservation[]): BodyLanguage {
  const total = obs.length;
  if (total === 0) {
    return { frames: 0, face_visible_pct: 0, eye_contact_pct: 0, head_movement_deg: 0 };
  }
  const faces = obs.filter((o) => o.face).length;
  const open = obs.filter((o): o is OpenEyes => o.face && !o.blink);
  const judged = total - (faces - open.length);
  return {
    frames: total,
    face_visible_pct: round1((100 * faces) / total),
    eye_contact_pct: judged ? round1((100 * open.filter((f) => f.eyeContact).length) / judged) : 0,
    head_movement_deg: round1(std(open.map((f) => f.yaw)) + std(open.map((f) => f.pitch))),
  };
}

/** MediaPipe мэдээллийн мөрөө (INFO: ...) console.error-оор гаргадаг тул Next-ийн алдааны цонх нээгддэг. Зөвхөн тэр мөрийг шүүнэ. */
let infoFiltered = false;
function filterMediaPipeInfo() {
  if (infoFiltered || typeof window === "undefined") return;
  infoFiltered = true;
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].startsWith("INFO:")) return;
    original(...args);
  };
}

/** GPU-ээр ачаална. GPU дэмжихгүй төхөөрөмж дээр CPU руу шилжинэ. */
export async function createFaceLandmarker(): Promise<FaceLandmarker> {
  filterMediaPipeInfo();
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  const create = (delegate: "GPU" | "CPU") =>
    FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: "VIDEO",
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    });
  try {
    return await create("GPU");
  } catch (e) {
    console.warn("MediaPipe GPU-ээр ажиллахгүй байна, CPU руу шилжлээ:", e);
    return create("CPU");
  }
}

/** Кадраас түүхий тоонуудыг гаргана. Нүүр олдоогүй бол null. */
export function detect(landmarker: FaceLandmarker, video: HTMLVideoElement, timestampMs: number): FaceFeatures | null {
  const res = landmarker.detectForVideo(video, timestampMs);
  if (!res.faceLandmarks.length || !res.facialTransformationMatrixes?.length) return null;
  const blend: Record<string, number> = {};
  for (const c of res.faceBlendshapes[0]?.categories ?? []) blend[c.categoryName] = c.score;
  const { yaw, pitch } = headAngles(res.facialTransformationMatrixes[0].data);
  return { yaw, pitch, gaze: gazeScore(blend), blink: blinkScore(blend), blend };
}

export function observe(landmarker: FaceLandmarker, video: HTMLVideoElement, timestampMs: number): FrameObservation {
  return classify(detect(landmarker, video, timestampMs));
}
