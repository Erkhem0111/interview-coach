'use client'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { getQuestions, speak, submitAnswer, type AnswerResult, type Question } from '@/lib/api'
import { useBodyLanguage } from '@/hooks/useBodyLanguage'
import type { InterviewState, TranscriptMessage } from '@/types'

type Action = 'answer' | 'skip' | 'end' | 'done'
type Phase = 'idle' | 'ask' | 'think' | 'listen'
export type EngineError = {
  code: 'noMic' | 'tooShort' | 'noSpeech' | 'questions' | 'answer'
  detail?: string
  question?: number // аль асуултын хариулт (1-ээс эхэлнэ)
}

/** Асуулт асуусны дараах бодох хугацаа (сек). Энэ хооронд өмнөх хариултыг ард нь шинжилнэ. */
export const THINK_SECONDS = 30
const MIN_ANSWER_MS = 1500
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Зөвхөн аудио бичнэ. Видео серверт явахгүй.
function pickMime(): { mime: string; ext: string } {
  const options = [
    { mime: 'audio/webm;codecs=opus', ext: 'webm' },
    { mime: 'audio/webm', ext: 'webm' },
    { mime: 'audio/mp4', ext: 'mp4' }, // Safari
  ]
  return options.find((o) => MediaRecorder.isTypeSupported(o.mime)) ?? { mime: '', ext: 'webm' }
}

function startRecording(stream: MediaStream | null) {
  const tracks = stream?.getAudioTracks() ?? []
  if (!tracks.length) return null
  const { mime, ext } = pickMime()
  const rec = new MediaRecorder(new MediaStream(tracks), mime ? { mimeType: mime } : undefined)
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data)
  }
  const stopped = new Promise<Blob>((resolve) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: mime || 'audio/webm' }))
  })
  rec.start()
  return {
    ext,
    stop: () => {
      if (rec.state !== 'inactive') rec.stop()
      return stopped
    },
  }
}

const message = (role: 'ai' | 'user', text: string): TranscriptMessage => ({
  id: crypto.randomUUID(),
  role,
  text,
  timestamp: new Date().toISOString(),
})

/**
 * Ярилцлагын урсгал (backend-тэй холбогдсон):
 * GET /questions → асуулт бүрт: POST /tts (Сараа ярина) → 30 сек бодох → хариулт (аудио бичлэг + MediaPipe)
 * → POST /answer-ыг АРД НЬ явуулж, хүлээхгүйгээр дараагийн асуулт руу шилжинэ.
 * Бүх асуулт дуусмагц үлдсэн шинжилгээг хүлээнэ ("analyzing"), дараа нь "ended".
 */
export function useInterviewEngine(
  stream: MediaStream | null,
  videoRef: RefObject<HTMLVideoElement | null>,
  count = 5,
) {
  const [state, setState] = useState<InterviewState>('idle')
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<AnswerResult[]>([])
  const [error, setError] = useState<EngineError | null>(null)
  const [answerSeconds, setAnswerSeconds] = useState(0)
  const [thinkSeconds, setThinkSeconds] = useState(THINK_SECONDS)
  const [jobCount, setJobCount] = useState({ total: 0, done: 0 })
  const body = useBodyLanguage(videoRef)

  const streamRef = useRef(stream)
  const bodyRef = useRef(body)
  useEffect(() => {
    streamRef.current = stream
    bodyRef.current = body
  })
  // MediaPipe-ийг prejoin дэлгэц дээр байхад нь ачаалж эхэлнэ. Ингэснээр 1-р хариултын биеийн хэлэмж алдагдахгүй.
  useEffect(() => {
    void bodyRef.current.init()
  }, [])

  const active = useRef(false)
  const phase = useRef<Phase>('idle')
  const resolver = useRef<((a: Action) => void) | null>(null)
  const skipRequested = useRef(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const qsRef = useRef<Question[]>([])
  const ttsCache = useRef(new Map<number, Promise<string | null>>())
  const aiIds = useRef(new Map<number, string>()) // асуулт → transcript дахь мессежийн id
  const results = useRef<(AnswerResult | null)[]>([])
  const jobs = useRef<Promise<void>[]>([])

  const go = useCallback((s: InterviewState) => setState(s), [])
  const settle = useCallback((a: Action) => {
    const r = resolver.current
    resolver.current = null
    r?.(a)
  }, [])
  const wait = useCallback(
    () =>
      new Promise<Action>((resolve) => {
        if (!active.current) return resolve('end')
        if (skipRequested.current) {
          skipRequested.current = false
          return resolve('skip')
        }
        resolver.current = resolve
      }),
    [],
  )

  /** Асуултын дууг татна. Дараагийн асуултынхыг урьдчилж татаж, хүлээлтийг багасгана. TTS унавал null. */
  const fetchTts = useCallback((i: number): Promise<string | null> => {
    const q = qsRef.current[i]
    if (!q) return Promise.resolve(null)
    let p = ttsCache.current.get(i)
    if (!p) {
      p = speak(q.text).catch((e) => {
        console.warn('TTS алдаа:', e) // TTS унасан ч асуултыг текстээр харуулж үргэлжилнэ
        return null
      })
      ttsCache.current.set(i, p)
    }
    return p
  }, [])

  const ask = useCallback(
    async (i: number): Promise<Action> => {
      phase.current = 'ask'
      go('processing')
      const url = await fetchTts(i)
      void fetchTts(i + 1)
      if (!active.current) return 'end'
      if (skipRequested.current) {
        skipRequested.current = false
        return 'skip'
      }
      // Асуулт хэрэглэгчид сонсогдож эхлэх мөчид л transcript-д орно.
      const m = message('ai', qsRef.current[i].text)
      aiIds.current.set(i, m.id)
      setTranscript((old) => [...old, m])
      if (!url) return 'done'
      const audio = new Audio(url)
      audioRef.current = audio
      audio.onended = () => settle('done')
      audio.onerror = () => settle('done')
      go('aiSpeaking')
      try {
        await audio.play()
      } catch {
        audioRef.current = null
        return 'done'
      }
      const action = await wait()
      audio.pause()
      audioRef.current = null
      URL.revokeObjectURL(url)
      return action
    },
    [fetchTts, go, settle, wait],
  )

  /** Бодох хугацаа: THINK_SECONDS-ээс 0 хүртэл тоолно. 0 болох эсвэл "Хариулж эхлэх" дарахад бичлэг эхэлнэ. */
  const think = useCallback(async (): Promise<Action> => {
    phase.current = 'think'
    const deadline = Date.now() + THINK_SECONDS * 1000
    setThinkSeconds(THINK_SECONDS)
    go('thinking')
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setThinkSeconds(left)
      if (left === 0) settle('answer')
    }, 250)
    try {
      return await wait()
    } finally {
      clearInterval(id)
    }
  }, [go, settle, wait])

  /** Хариултыг ард нь шинжлүүлнэ. Үр дүн ирмэгц transcript болон results-д орно. */
  const submitInBackground = useCallback(
    (i: number, q: Question, blob: Blob, ext: string, bodyLanguage: Parameters<typeof submitAnswer>[3]) => {
      setJobCount((c) => ({ ...c, total: c.total + 1 }))
      const job = (async () => {
        try {
          let res: AnswerResult | null = null
          for (let attempt = 0; attempt < 2 && !res; attempt++) {
            try {
              res = await submitAnswer(q.text, blob, ext, bodyLanguage)
            } catch (e) {
              if (attempt === 1) {
                setError({ code: 'answer', detail: e instanceof Error ? e.message : String(e), question: i + 1 })
              } else {
                await sleep(1500) // сүлжээний түр саатал байж болно, нэг удаа дахин оролдоно
              }
            }
          }
          if (!res) return
          if (res.stt.no_speech || !res.stt.text.trim()) {
            setError({ code: 'noSpeech', question: i + 1 }) // дуу алга: энэ асуулт тооцогдохгүй
            return
          }
          results.current[i] = res
          const m = message('user', res.stt.text)
          setTranscript((old) => {
            const at = old.findIndex((x) => x.id === aiIds.current.get(i))
            if (at < 0) return [...old, m]
            const copy = [...old]
            copy.splice(at + 1, 0, m) // асуултынхаа яг дараа
            return copy
          })
        } finally {
          setJobCount((c) => ({ ...c, done: c.done + 1 }))
        }
      })()
      jobs.current.push(job)
    },
    [],
  )

  const listen = useCallback(
    async (q: Question, i: number): Promise<Action> => {
      phase.current = 'listen'
      for (;;) {
        const rec = startRecording(streamRef.current)
        if (!rec) {
          setError({ code: 'noMic' })
          go('listening')
          const a = await wait()
          if (a === 'answer') continue
          return a
        }
        const startedAt = Date.now()
        setAnswerSeconds(0)
        go('listening')
        bodyRef.current.start()
        const action = await wait()
        const blob = await rec.stop()
        const bodyLanguage = bodyRef.current.stop()
        if (action !== 'answer') return action
        if (Date.now() - startedAt < MIN_ANSWER_MS) {
          setError({ code: 'tooShort' })
          continue
        }
        submitInBackground(i, q, blob, rec.ext, bodyLanguage)
        return 'answer'
      }
    },
    [go, submitInBackground, wait],
  )

  /** Үлдсэн шинжилгээг хүлээж, хариултуудыг асуултын дарааллаар нь гаргана. */
  const finalize = useCallback(async () => {
    active.current = false
    phase.current = 'idle'
    go('analyzing')
    await Promise.allSettled(jobs.current)
    setAnswers(results.current.filter((r): r is AnswerResult => !!r))
    go('ended')
  }, [go])

  const start = useCallback(async () => {
    if (active.current) return
    active.current = true
    skipRequested.current = false
    qsRef.current = []
    ttsCache.current.clear()
    aiIds.current.clear()
    results.current = []
    jobs.current = []
    setTranscript([])
    setAnswers([])
    setError(null)
    setIndex(0)
    setJobCount({ total: 0, done: 0 })
    phase.current = 'ask'
    go('processing')
    void bodyRef.current.init() // MediaPipe-ийг ард нь ачаална. Бүтэлгүйтвэл биеийн хэлэмжгүйгээр үргэлжилнэ.
    let qs: Question[]
    try {
      qs = await getQuestions(count)
    } catch (e) {
      if (active.current) {
        active.current = false
        setError({ code: 'questions', detail: e instanceof Error ? e.message : String(e) })
        go('ended')
      }
      return
    }
    if (!active.current) return
    qsRef.current = qs
    setQuestions(qs)
    for (let i = 0; i < qs.length && active.current; i++) {
      setIndex(i)
      let action = await ask(i)
      if (action === 'end') break
      if (action === 'skip') continue
      action = await think()
      if (action === 'end') break
      if (action === 'skip') continue
      action = await listen(qs[i], i)
      if (action === 'end') break
    }
    await finalize()
  }, [ask, count, finalize, go, listen, think])

  const stop = useCallback(() => {
    if (!active.current) return
    active.current = false // давталт дуусаж, finalize() өмнө илгээсэн хариултуудыг хүлээнэ
    audioRef.current?.pause()
    settle('end')
  }, [settle])

  const finishAnswer = useCallback(() => {
    if ((phase.current === 'listen' || phase.current === 'think') && resolver.current) settle('answer')
  }, [settle])

  const skip = useCallback(() => {
    if (phase.current === 'idle') return
    if (resolver.current) settle('skip')
    else skipRequested.current = true
  }, [settle])

  useEffect(() => stop, [stop]) // нүүрийг орхиход бүх зүйлийг зогсооно

  // Хариулж байх хугацаа (сек). Тэг болгох ажлыг listen() хийнэ.
  useEffect(() => {
    if (state !== 'listening') return
    const id = setInterval(() => setAnswerSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [state])

  return {
    state,
    transcript,
    answers,
    error,
    answerSeconds,
    thinkSeconds,
    pending: jobCount.total - jobCount.done,
    analysisProgress: jobCount,
    bodyStatus: body.status,
    currentQuestion: questions[index],
    progress: { current: Math.min(index + 1, questions.length || count), total: questions.length || count },
    start,
    finishAnswer,
    skip,
    stop,
  }
}
