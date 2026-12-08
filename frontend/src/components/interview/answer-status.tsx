'use client'
import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { InterviewState } from '@/types'

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function Chip({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'rec' }) {
  return (
    <div
      role="status"
      className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold backdrop-blur ${
        tone === 'rec' ? 'bg-[#d84f58]/80' : 'bg-black/60'
      }`}
    >
      {children}
    </div>
  )
}

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1 text-xs text-white/70 backdrop-blur">
      {children}
    </p>
  )
}

/**
 * Яг одоо юу болж байгааг нэг заагчаар хэлнэ: асуулт бэлдэж / Сара асууж / бодох хугацаа / таны ээлж (цагтай).
 * Бодох хугацааны тоолуурыг баруун дээд буланд, шинжилгээний явцыг доорх жижиг мөрөнд харуулна.
 */
export function AnswerStatus({
  state,
  answerSeconds,
  pending,
}: {
  state: InterviewState
  answerSeconds: number
  pending: number
}) {
  const t = useTranslations('interview')
  if (state === 'processing')
    return (
      <Chip>
        <Loader2 size={16} className="animate-spin" />
        {t('statusPreparing')}
      </Chip>
    )
  if (state === 'aiSpeaking') return <Chip>{t('statusAsking')}</Chip>
  if (state === 'thinking')
    return (
      <div className="flex flex-col items-center gap-2">
        <Chip>{t('statusThinking')}</Chip>
        {pending > 0 ? (
          <Hint>
            <Loader2 size={12} className="animate-spin" />
            {t('analyzingPrev')}
          </Hint>
        ) : (
          <Hint>{t('hintSpeak')}</Hint>
        )}
      </div>
    )
  if (state === 'listening')
    return (
      <div className="flex flex-col items-center gap-2">
        <Chip tone="rec">
          <span className="size-2 animate-pulse rounded-full bg-white" />
          {t('statusYourTurn')} · {mmss(answerSeconds)}
        </Chip>
        <Hint>{t('hintSpeak')}</Hint>
      </div>
    )
  return null
}
