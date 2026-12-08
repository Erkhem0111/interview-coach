// Backend-тэй харилцах функцууд. Endpoint-уудын тайлбар: docs/api.md

import type { BodyLanguage } from "@/lib/bodyLanguage";
import { getToken } from "@/lib/auth-token";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Question = { id: string; category: string; text: string };

export type StarKey = "situation" | "task" | "action" | "result";

export type Evaluation = {
  star: Record<StarKey, { score: number; comment: string }>;
  total: number;
  max_total: number;
  strength?: string;
  improvement: string;
  example_answer?: string;
  follow_up?: string;
  summary: string;
};

export type SpeechMetrics = {
  duration_s: number;
  speech_s: number;
  word_count: number;
  words_per_minute: number;
  pauses: number;
  long_pauses: number;
  longest_pause_s: number;
  filler_words: Record<string, number>;
  vad: string;
  speech_ratio_pct?: number;
  syllable_count?: number;
  syllables_per_second?: number;
  pauses_250ms?: number;
  mean_pause_s?: number;
  pace_status?: "slow" | "typical" | "fast" | "insufficient";
};

export type AnswerResult = {
  question: string;
  stt: { text: string; model: string; no_speech?: boolean };
  speech: SpeechMetrics;
  evaluation: Evaluation | { error: string } | null;
  body_language: BodyLanguage | null;
};

/** Нэвтэрсэн хэрэглэгчийн token. Зардалтай endpoint-ууд (STT, TTS, Gemini) үүнийг шаардана. */
function authHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function check(res: Response): Promise<Response> {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail ?? detail;
    } catch {}
    throw new Error(`${res.status}: ${detail}`);
  }
  return res;
}

export async function getQuestions(n = 5): Promise<Question[]> {
  const res = await check(await fetch(`${API_URL}/questions?n=${n}`));
  return res.json();
}

export async function speak(text: string): Promise<string> {
  const res = await check(
    await fetch(`${API_URL}/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ text }),
    }),
  );
  return URL.createObjectURL(await res.blob());
}

/** Зөвхөн аудио болон browser-ийн тооцсон биеийн хэлэмжийн тоонуудыг илгээнэ. Видео илгээхгүй. */
export async function submitAnswer(
  question: string,
  audio: Blob,
  ext: string,
  bodyLanguage: BodyLanguage | null,
): Promise<AnswerResult> {
  const form = new FormData();
  form.append("question", question);
  form.append("file", audio, `answer.${ext}`);
  if (bodyLanguage) form.append("body_language", JSON.stringify(bodyLanguage));
  const res = await check(await fetch(`${API_URL}/answer`, { method: "POST", body: form, headers: authHeaders() }));
  return res.json();
}
