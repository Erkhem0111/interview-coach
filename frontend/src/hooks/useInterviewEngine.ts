'use client'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { getQuestions, speak, submitAnswer, type AnswerResult, type Question } from '@/lib/api'
import { useBodyLanguage } from '@/hooks/useBodyLanguage'
import type { InterviewState, TranscriptMessage } from '@/types'

type Action = 'answer' | 'skip' | 'end' | 'done'
type Phase = 'idle' | 'ask' | 'listen' | 'submit'
export type EngineError = { code: 'noMic' | 'tooShort' | 'noSpeech' | 'questions' | 'answer'; detail?: string }
/** Хариулт илгээсний дараах хүлээлт. estimate нь тооцоолол (сек): STT ≈ аудионы урттай тэнцүү + Gemini ~15 сек. */
export type Analysis = { startedAt: number; estimate: number }

const MIN_ANSWER_MS = 1500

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
 * Жинхэнэ ярилцлагын урсгал (backend-тэй холбогдсон):
 * GET /questions → асуулт бүрт POST /tts (Сараа ярина) → хэрэглэгч хариулна (аудио бичлэг + MediaPipe)
 * → "Хариулт дуусгах" → POST /answer (STT + хурд + STAR) → дараагийн асуулт.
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
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const body = useBodyLanguage(videoRef)

  const streamRef = useRef(stream)
  const bodyRef = useRef(body)
  useEffect(() => {
    streamRef.current = stream
    bodyRef.current = body
  })

  const active = useRef(false)
  const phase = useRef<Phase>('idle')
  const resolver = useRef<((a: Action) => void) | null>(null)
  const skipRequested = useRef(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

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

  const ask = useCallback(
    async (text: string): Promise<Action> => {
      phase.current = 'ask'
      go('processing')
      let url: string | null = null
      try {
        url = await speak(text)
      } catch (e) {
        console.warn('TTS алдаа:', e) // TTS унасан ч асуултыг текстээр харуулж үргэлжилнэ
      }
      if (!active.current) return 'end'
      if (skipRequested.current) {
        skipRequested.current = false
        return 'skip'
      }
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
    [go, settle, wait],
  )

  const listen = useCallback(
    async (q: Question): Promise<Action> => {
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
        phase.current = 'submit'
        go('processing')
        const seconds = (Date.now() - startedAt) / 1000
        setAnalysis({ startedAt: Date.now(), estimate: Math.round(seconds * 1.05 + 15) })
        try {
          const res = await submitAnswer(q.text, blob, rec.ext, bodyLanguage)
          if (!active.current) return 'end'
          if (res.stt.no_speech || !res.stt.text.trim()) {
            setError({ code: 'noSpeech' }) // дуу алга: дүгнэлт хийхгүй, дахин хариулуулна
            phase.current = 'listen'
            continue
          }
          setTranscript((old) => [...old, message('user', res.stt.text)])
          setAnswers((old) => [...old, res])
          return 'answer'
        } catch (e) {
          if (!active.current) return 'end'
          setError({ code: 'answer', detail: e instanceof Error ? e.message : String(e) })
          phase.current = 'listen' // алдаа гарвал дахин хариулж болно
        } finally {
          setAnalysis(null)
        }
      }
    },
    [go, wait],
  )

  const start = useCallback(async () => {
    if (active.current) return
    active.current = true
    skipRequested.current = false
    setTranscript([])
    setAnswers([])
    setError(null)
    setIndex(0)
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
    setQuestions(qs)
    for (let i = 0; i < qs.length && active.current; i++) {
      setIndex(i)
      setTranscript((old) => [...old, message('ai', qs[i].text)])
      let action = await ask(qs[i].text)
      if (action === 'end') break
      if (action === 'skip') continue
      action = await listen(qs[i])
      if (action === 'end') break
    }
    if (active.current) {
      active.current = false
      phase.current = 'idle'
      go('ended')
    }
  }, [ask, count, go, listen])

  const stop = useCallback(() => {
    if (!active.current) return
    active.current = false
    phase.current = 'idle'
    audioRef.current?.pause()
    settle('end')
    go('ended')
  }, [go, settle])

  const finishAnswer = useCallback(() => {
    if (phase.current === 'listen' && resolver.current) settle('answer')
  }, [settle])

  const skip = useCallback(() => {
    if (phase.current !== 'ask' && phase.current !== 'listen') return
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
    analysis,
    bodyStatus: body.status,
    currentQuestion: questions[index],
    progress: { current: Math.min(index + 1, questions.length || count), total: questions.length || count },
    start,
    finishAnswer,
    skip,
    stop,
  }
}
