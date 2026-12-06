// Backend-тэй харилцах функцууд. Endpoint-уудын тайлбар: docs/api.md

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Question = { id: string; category: string; text: string };

export type Evaluation = {
  scores: { relevance: number; structure: number; specificity: number; clarity: number };
  overall: number;
  strengths: string[];
  improvements: string[];
  summary: string;
};

export type SpeechMetrics = {
  duration_s?: number;
  speech_s?: number;
  words_per_minute?: number;
  long_pauses?: number;
  longest_pause_s?: number;
  hesitations: number;
  filler_words: Record<string, number>;
  word_count: number;
};

export type BodyLanguage = {
  frames: number;
  face_visible_pct: number;
  eye_contact_pct: number;
  smile_pct: number;
  head_movement_deg: number;
};

export type AnswerResult = {
  question: string;
  stt: { text: string; model: string };
  speech: SpeechMetrics;
  evaluation: Evaluation | { error: string } | null;
  body_language: BodyLanguage;
};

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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    }),
  );
  return URL.createObjectURL(await res.blob());
}

export async function submitAnswer(question: string, recording: Blob, ext: string): Promise<AnswerResult> {
  const form = new FormData();
  form.append("question", question);
  form.append("file", recording, `answer.${ext}`);
  const res = await check(await fetch(`${API_URL}/answer`, { method: "POST", body: form }));
  return res.json();
}
