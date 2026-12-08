import type { AnswerResult, Evaluation, StarKey } from '@/lib/api'

export const STAR_KEYS: StarKey[] = ['situation', 'task', 'action', 'result']

export type Pace = 'slow' | 'typical' | 'fast' | 'insufficient'

// Монгол ярианы жишиг: Dashdorj нар (2023), Халх аялгууны чөлөөт яриа, дундаж 5.36 үе/сек, SD 0.88. backend/app/services/speech_metrics.py-тай ижил.
const MN_SPS_MEAN = 5.36
const MN_SPS_SD = 0.88

export function starOf(answer: AnswerResult): Evaluation | null {
  const ev = answer.evaluation
  return ev && 'star' in ev ? ev : null
}

/** Нийт оноо (0–100): авсан STAR оноо / авч болох оноо. Үнэлгээгүй бол 0. */
export function overallScore(answers: AnswerResult[]): number {
  const evals = answers.map(starOf).filter((e): e is Evaluation => e !== null)
  const max = evals.reduce((sum, e) => sum + e.max_total, 0)
  if (!max) return 0
  return Math.round((100 * evals.reduce((sum, e) => sum + e.total, 0)) / max)
}

/** S/T/A/R тус бүрийн дундаж (0–2). */
export function starAverages(answers: AnswerResult[]): Record<StarKey, number> | null {
  const evals = answers.map(starOf).filter((e): e is Evaluation => e !== null)
  if (!evals.length) return null
  const avg = (key: StarKey) => evals.reduce((sum, e) => sum + e.star[key].score, 0) / evals.length
  return { situation: avg('situation'), task: avg('task'), action: avg('action'), result: avg('result') }
}

export function classifyPace(syllablesPerSecond: number, speechSeconds: number): Pace {
  if (speechSeconds <= 1 || syllablesPerSecond <= 0) return 'insufficient'
  if (syllablesPerSecond < MN_SPS_MEAN - MN_SPS_SD) return 'slow'
  if (syllablesPerSecond > MN_SPS_MEAN + MN_SPS_SD) return 'fast'
  return 'typical'
}

export function speechSummary(answers: AnswerResult[]) {
  const speech = answers.map((a) => a.speech)
  const speechS = speech.reduce((sum, s) => sum + s.speech_s, 0)
  const durationS = speech.reduce((sum, s) => sum + s.duration_s, 0)
  const words = speech.reduce((sum, s) => sum + s.word_count, 0)
  const wpm = speechS > 1 ? Math.round((words / (speechS / 60)) * 10) / 10 : 0
  const syllables = speech.reduce((sum, s) => sum + (s.syllable_count ?? 0), 0)
  const sps = speechS > 1 ? Math.round((syllables / speechS) * 100) / 100 : 0
  const fillers: Record<string, number> = {}
  for (const s of speech) for (const [w, n] of Object.entries(s.filler_words ?? {})) fillers[w] = (fillers[w] ?? 0) + n
  return {
    wpm,
    sps,
    pace: classifyPace(sps, speechS),
    pauses: speech.reduce((sum, s) => sum + s.pauses, 0),
    longPauses: speech.reduce((sum, s) => sum + s.long_pauses, 0),
    longestPause: Math.max(0, ...speech.map((s) => s.longest_pause_s)),
    speechRatio: durationS > 0 ? Math.round((1000 * speechS) / durationS) / 10 : 0,
    fillers: Object.entries(fillers).sort((a, b) => b[1] - a[1]),
  }
}

/** Биеийн хэлэмж: кадрын тоогоор жинлэсэн дундаж. MediaPipe ажиллаагүй бол null. */
export function bodySummary(answers: AnswerResult[]) {
  const items = answers.map((a) => a.body_language).filter((b) => b && b.frames > 0)
  const frames = items.reduce((sum, b) => sum + (b?.frames ?? 0), 0)
  if (!frames) return null
  const weighted = (pick: (b: NonNullable<(typeof items)[number]>) => number) =>
    Math.round((10 * items.reduce((sum, b) => sum + pick(b!) * b!.frames, 0)) / frames) / 10
  return { eyeContact: weighted((b) => b.eye_contact_pct), faceVisible: weighted((b) => b.face_visible_pct) }
}
