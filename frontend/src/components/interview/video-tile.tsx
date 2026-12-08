'use client'
import { useEffect, type RefObject } from 'react'
import { MicOff, UserRound, Volume2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { InterviewState } from '@/types'
export function UserVideo({
  stream,
  camera,
  mic,
  level,
  videoRef,
}: {
  stream: MediaStream | null
  camera: boolean
  mic: boolean
  level: number
  videoRef?: RefObject<HTMLVideoElement | null>
}) {
  const t = useTranslations('interview')
  useEffect(() => {
    if (videoRef?.current) videoRef.current.srcObject = stream
  }, [stream, camera, videoRef])
  return (
    <div className="relative flex aspect-video min-h-28 items-center justify-center overflow-hidden rounded-2xl bg-[#383a48] text-white">
      {stream && camera ? (
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-full w-full scale-x-[-1] object-cover"
        />
      ) : (
        <div className="flex size-16 items-center justify-center rounded-full bg-[#6258d8] text-2xl font-bold">
          Н
        </div>
      )}
      <div className="absolute bottom-2 left-2 flex items-center gap-2 rounded-lg bg-black/40 px-2 py-1 text-xs">
        <span>{t('you')}</span>
        {!mic && <MicOff size={13} />}
      </div>
      <div
        className="absolute bottom-3 right-3 flex h-5 items-center gap-0.5"
        aria-label={`${t('mic')}: ${Math.round(level * 100)}%`}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className="w-1 rounded-full bg-white"
            style={{ height: `${Math.max(4, Math.min(20, level * 100 * ((n % 3) + 1)))}px` }}
          />
        ))}
      </div>
    </div>
  )
}
export function Interviewer({ state }: { state: InterviewState }) {
  const t = useTranslations('interview')
  return (
    <div className="flex h-full min-h-[350px] flex-col items-center justify-center rounded-2xl bg-[#30313d] p-6 text-white">
      <div
        className={`flex size-40 items-center justify-center rounded-full border-4 bg-[#d8d6f2] text-[#6258d8] shadow-xl sm:size-52 ${state === 'aiSpeaking' ? 'animate-pulse border-[#aaa3ff]' : 'border-[#777789]'}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- зураг байхгүй бол placeholder icon харуулна */}
        <img
          src="/interviewer.png"
          alt=""
          className="size-full rounded-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = 'none'
            event.currentTarget.nextElementSibling?.classList.remove('hidden')
          }}
        />
        <UserRound size={90} className="hidden" />
      </div>
      <p className="mt-6 font-semibold">
        {t('saraa')} <span className="text-white/50">·</span> {t('role')}
      </p>
      <div className="mt-3 flex items-center gap-2 rounded-full bg-black/20 px-3 py-1.5 text-xs text-white/70">
        {state === 'aiSpeaking' && <Volume2 size={13} />}{' '}
        {state === 'aiSpeaking'
          ? t('speaking')
          : state === 'processing'
            ? t('thinking')
            : state === 'thinking'
              ? t('waitingYou')
              : t('listening')}
      </div>
    </div>
  )
}
