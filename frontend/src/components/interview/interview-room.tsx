'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Signal, Sparkles, X } from 'lucide-react'
import { useApp } from '@/components/layout/providers'
import { useMediaStream } from '@/hooks/useMediaStream'
import { useAudioLevel } from '@/hooks/useAudioLevel'
import { useInterviewEngine } from '@/hooks/useInterviewEngine'
import { useCallTimer } from '@/hooks/useCallTimer'
import { generateFeedback } from '@/lib/services'
import { Prejoin } from './prejoin'
import { Interviewer, UserVideo } from './video-tile'
import { Transcript } from './transcript'
import { Controls } from './controls'
export function InterviewRoom() {
  const t = useTranslations('interview')
  const c = useTranslations('common')
  const p = useTranslations('profession')
  const locale = useLocale()
  const router = useRouter()
  const { setup, addSession, settings } = useApp()
  const media = useMediaStream(settings.defaultCamera, settings.defaultMic)
  const audio = useAudioLevel(media.stream)
  const engine = useInterviewEngine(setup.language, audio.level, setup.profession, setup.type)
  const [joined, setJoined] = useState(false)
  const [captions, setCaptions] = useState(settings.captions)
  const [showTranscript, setShowTranscript] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const timer = useCallTimer(joined && engine.state !== 'ended')
  useEffect(() => {
    if (engine.state !== 'ended') return
    let active = true
    void generateFeedback().then(() => {
      if (active) {
        addSession({
          ...setup,
          status: 'completed',
          date: new Date().toISOString(),
          score: 82,
          transcript: engine.transcript,
        })
        router.push(`/${locale}/results/${setup.id}`)
      }
    })
    return () => {
      active = false
    }
  }, [engine.state])
  if (!joined)
    return (
      <div className="min-h-screen bg-[#1e1f29]">
        <Prejoin
          {...media}
          level={audio.level}
          join={() => {
            void audio.initialize()
            setJoined(true)
            engine.start()
          }}
        />
      </div>
    )
  if (engine.state === 'ended')
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#1e1f29] px-5 text-center text-white">
        <Sparkles className="animate-pulse text-[#aaa3ff]" size={40} />
        <h1 className="text-2xl font-bold">{t('generating')}</h1>
        <p className="text-sm text-white/60">{t('generatingDesc')}</p>
      </div>
    )
  return (
    <div className="flex min-h-screen flex-col bg-[#1e1f29] p-3 text-white sm:h-screen sm:p-5">
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-2 pb-3">
        <div>
          <p className="text-sm font-bold">{t('title')}</p>
          <p className="mt-1 text-xs text-white/50">
            {p(setup.profession)} · {t('mock')}
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-white/70">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#d84f58]" /> REC
          </span>
          <span>{timer}</span>
          <span>{t('question', engine.progress)}</span>
          <Signal size={16} />
        </div>
      </header>
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(270px,3fr)]">
        <div className="relative min-h-[420px]">
          <Interviewer state={engine.state} />
          <div className="absolute bottom-4 right-4 w-32 sm:w-52">
            <UserVideo
              stream={media.stream}
              camera={media.camera}
              mic={media.mic}
              level={audio.level}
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
          toggleCamera={media.toggleCamera}
          toggleMic={media.toggleMic}
          toggleCaptions={() => setCaptions(!captions)}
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
