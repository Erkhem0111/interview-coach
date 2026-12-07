// Биеийн хэлэмжийг browser дотор MediaPipe Face Landmarker-аар тооцно.
// Видео сервер рүү ИЛГЭЭГДЭХГҮЙ: зөвхөн доорх тоонууд backend руу явна.
//
// Босго утгууд таамаг. Багийнхан өөрсдийн бичлэг дээр шалгаж тааруулна.

import type { FaceLandmarker } from "@mediapipe/tasks-vision";

export const YAW_MAX = 20; // градус
export const PITCH_MAX = 20;
export const GAZE_MAX = 0.55; // eyeLook* blendshape-ийн дээд утга
export const SMILE_MIN = 0.4;

const MEDIAPIPE_VERSION = "1.3.0"; // package.json-ийн @mediapipe/tasks-vision хувилбартай ижил байлга
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export type BodyLanguage = {
  frames: number;
  face_visible_pct: number;
  eye_contact_pct: number;
  smile_pct: number;
  head_movement_deg: number;
};

export type FrameObservation =
  | { face: false }
  | { face: true; yaw: number; pitch: number; eyeContact: boolean; smile: boolean };

const GAZE_KEYS = [
  "eyeLookOutLeft",
  "eyeLookOutRight",
  "eyeLookInLeft",
  "eyeLookInRight",
  "eyeLookUpLeft",
  "eyeLookUpRight",
  "eyeLookDownLeft",
  "eyeLookDownRight",
];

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

export function isEyeContact(yaw: number, pitch: number, blend: Record<string, number>): boolean {
  const gaze = Math.max(...GAZE_KEYS.map((k) => blend[k] ?? 0));
  return Math.abs(yaw) <= YAW_MAX && Math.abs(pitch) <= PITCH_MAX && gaze <= GAZE_MAX;
}

function std(xs: number[]): number {
  if (xs.length === 0) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
}

const round1 = (x: number) => Math.round(x * 10) / 10;

export function summarize(obs: FrameObservation[]): BodyLanguage {
  const total = obs.length;
  const faces = obs.filter((o): o is Extract<FrameObservation, { face: true }> => o.face);
  if (total === 0) {
    return { frames: 0, face_visible_pct: 0, eye_contact_pct: 0, smile_pct: 0, head_movement_deg: 0 };
  }
  return {
    frames: total,
    face_visible_pct: round1((100 * faces.length) / total),
    eye_contact_pct: round1((100 * faces.filter((f) => f.eyeContact).length) / total),
    smile_pct: round1((100 * faces.filter((f) => f.smile).length) / total),
    head_movement_deg: round1(std(faces.map((f) => f.yaw)) + std(faces.map((f) => f.pitch))),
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

export async function createFaceLandmarker(): Promise<FaceLandmarker> {
  filterMediaPipeInfo();
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  return FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
    runningMode: "VIDEO",
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });
}

export function observe(landmarker: FaceLandmarker, video: HTMLVideoElement, timestampMs: number): FrameObservation {
  const res = landmarker.detectForVideo(video, timestampMs);
  if (!res.faceLandmarks.length || !res.facialTransformationMatrixes.length) return { face: false };
  const blend: Record<string, number> = {};
  for (const c of res.faceBlendshapes[0]?.categories ?? []) blend[c.categoryName] = c.score;
  const { yaw, pitch } = headAngles(res.facialTransformationMatrixes[0].data);
  const smile = ((blend.mouthSmileLeft ?? 0) + (blend.mouthSmileRight ?? 0)) / 2;
  return { face: true, yaw, pitch, eyeContact: isEyeContact(yaw, pitch, blend), smile: smile >= SMILE_MIN };
}
