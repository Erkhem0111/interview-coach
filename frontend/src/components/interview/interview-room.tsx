'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Signal, X } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/components/layout/providers'
import { useMediaStream } from '@/hooks/useMediaStream'
import { useAudioLevel } from '@/hooks/useAudioLevel'
import { useInterviewEngine } from '@/hooks/useInterviewEngine'
import { overallScore } from '@/lib/results'
import { Prejoin } from './prejoin'
import { Interviewer, UserVideo } from './video-tile'
import { Transcript } from './transcript'
import { Controls } from './controls'
import { AnswerStatus } from './answer-status'
import { AnalyzingScreen } from './analyzing-screen'
export function InterviewRoom() {
  const t = useTranslations('interview')
  const c = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const { setup, addSession, settings } = useApp()
  const media = useMediaStream(settings.defaultCamera, settings.defaultMic)
  const audio = useAudioLevel(media.stream)
  const videoRef = useRef<HTMLVideoElement>(null)
  const engine = useInterviewEngine(media.stream, videoRef)
  const [joined, setJoined] = useState(false)
  const [captions, setCaptions] = useState(settings.captions)
  const [showTranscript, setShowTranscript] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const joinedAt = useRef(0)
  const saved = useRef(false)
  const { error } = engine
  useEffect(() => {
    if (!error) return
    const text = {
      noMic: t('errNoMic'),
      tooShort: t('errTooShort'),
      noSpeech: t('errNoSpeech'),
      questions: t('errQuestions'),
      answer: t('errAnswer'),
    }[error.code]
    const where = error.question ? `${t('errPrefix', { n: error.question })}: ` : ''
    toast.error(`${where}${text}${error.detail ? ` (${error.detail})` : ''}`)
  }, [error, t])
  useEffect(() => {
    if (engine.state !== 'ended' || saved.current) return
    saved.current = true
    if (engine.answers.length === 0) {
      toast.error(t('noAnswers'))
      router.replace(`/${locale}/upload`)
      return
    }
    const id = crypto.randomUUID()
    addSession({
      ...setup,
      id,
      status: 'completed',
      date: new Date().toISOString(),
      duration: Math.max(1, Math.round((Date.now() - joinedAt.current) / 60000)),
      score: overallScore(engine.answers),
      transcript: engine.transcript,
      answers: engine.answers,
    })
    router.push(`/${locale}/results/${id}`)
  }, [engine.state, engine.answers, engine.transcript, addSession, setup, router, locale, t])
  if (!joined)
    return (
      <div className="min-h-screen bg-[#1e1f29]">
        <Prejoin
          {...media}
          level={audio.level}
          join={() => {
            void audio.initialize()
            joinedAt.current = Date.now()
            setJoined(true)
            void engine.start()
          }}
        />
      </div>
    )
  if (engine.state === 'analyzing' || engine.state === 'ended')
    return <AnalyzingScreen {...engine.analysisProgress} />
  return (
    <div className="flex min-h-screen flex-col bg-[#1e1f29] p-3 text-white sm:h-screen sm:p-5">
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-2 pb-3">
        <div>
          <p className="text-sm font-bold">{t('title')}</p>
          <p className="mt-1 text-xs text-white/50">
            {engine.currentQuestion?.category ?? ''}
            {engine.bodyStatus === 'loading' && ` · ${t('bodyLoading')}`}
            {engine.bodyStatus === 'error' && ` · ${t('bodyError')}`}
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-white/70">
          {engine.state === 'thinking' && (
            <div
              className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-1.5"
              aria-label={`${t('thinkTime')}: ${engine.thinkSeconds}`}
            >
              <span className="text-xs text-white/70">{t('thinkTime')}</span>
              <span
                className={`font-mono text-2xl font-bold tabular-nums ${engine.thinkSeconds <= 5 ? 'text-[#ff8a92]' : 'text-[#aaa3ff]'}`}
              >
                0:{String(engine.thinkSeconds).padStart(2, '0')}
              </span>
            </div>
          )}
          <span>{t('question', engine.progress)}</span>
          <Signal size={16} />
        </div>
      </header>
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(270px,3fr)]">
        <div className="relative min-h-[420px]">
          <Interviewer state={engine.state} />
          <div className="absolute left-1/2 top-4 -translate-x-1/2">
            <AnswerStatus
              state={engine.state}
              answerSeconds={engine.answerSeconds}
              pending={engine.pending}
            />
          </div>
          <div className="absolute bottom-4 right-4 w-32 sm:w-52">
            <UserVideo
              stream={media.stream}
              camera={media.camera}
              mic={media.mic}
              level={audio.level}
              videoRef={videoRef}
            />
          </div>
          {captions && engine.transcript.at(-1)?.text && (
            <div className="absolute bottom-4 left-4 right-40 max-w-lg rounded-xl bg-black/60 px-3 py-2 text-xs leading-5 sm:right-60 sm:text-sm">
              {engine.transcript.at(-1)?.text}
            </div>
          )}
        </div>
        <div className="hidden min-h-0 lg:block">
          <Transcript messages={engine.transcript} state={engine.state} />
        </div>
      </div>
      <div className="flex justify-center py-4">
        <Controls
          camera={media.camera}
          mic={media.mic}
          captions={captions}
          canFinish={engine.state === 'listening' || engine.state === 'thinking'}
          thinking={engine.state === 'thinking'}
          toggleCamera={media.toggleCamera}
          toggleMic={media.toggleMic}
          toggleCaptions={() => setCaptions(!captions)}
          finish={engine.finishAnswer}
          skip={engine.skip}
          end={() => setConfirm(true)}
          transcript={() => setShowTranscript(true)}
        />
      </div>
      {showTranscript && (
        <div className="fixed inset-0 z-40 flex items-end justify-end bg-black/60 lg:hidden">
          <div className="h-[70vh] w-full max-w-md p-3">
            <button
              aria-label={t('transcript')}
              onClick={() => setShowTranscript(false)}
              className="absolute right-6 top-[32%] z-10 flex size-11 items-center justify-center"
            >
              <X size={20} />
            </button>
            <Transcript messages={engine.transcript} state={engine.state} />
          </div>
        </div>
      )}
      {confirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="end-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#30313d] p-6">
            <h2 id="end-title" className="text-lg font-bold">
              {t('endTitle')}
            </h2>
            <p className="mt-2 text-sm leading-6 text-white/60">{t('endText')}</p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setConfirm(false)} className="btn bg-white/10">
                {c('cancel')}
              </button>
              <button onClick={engine.stop} className="btn bg-[#d84f58]">
                {t('endConfirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
