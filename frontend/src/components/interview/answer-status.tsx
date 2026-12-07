'use client'
import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Analysis } from '@/hooks/useInterviewEngine'
import type { InterviewState } from '@/types'

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
/** Шинжилгээ энэ хугацаанаас (сек) удвал л хувийг үзүүлнэ. Богино хугацаанд зөвхөн энгийн ачаалал. */
const SHOW_PERCENT_AFTER_S = 20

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

function Analyzing({ analysis }: { analysis: Analysis }) {
  const t = useTranslations('interview')
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setElapsed((Date.now() - analysis.startedAt) / 1000), 500)
    return () => clearInterval(id)
  }, [analysis.startedAt])
  const slow = elapsed > SHOW_PERCENT_AFTER_S
  const percent = Math.min(95, Math.round((100 * elapsed) / analysis.estimate))
  const left = Math.max(0, Math.round(analysis.estimate - elapsed))
  return (
    <div className="flex flex-col items-center gap-2">
      <Chip>
        <Loader2 size={16} className="animate-spin" />
        {t('analyzing')}
      </Chip>
      {slow && (
        <div className="w-64 rounded-2xl bg-black/60 px-4 py-2 text-xs backdrop-blur">
          <div
            className="h-1.5 rounded-full bg-white/15"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-[#aaa3ff] transition-all" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-2 text-center text-white/70">
            {left > 0 ? t('analyzingProgress', { percent, seconds: left }) : t('analyzingLong')}
          </p>
        </div>
      )}
    </div>
  )
}

/** Яг одоо юу болж байгааг нэг заагчаар хэлнэ: асуулт бэлдэж / Сара асууж / таны ээлж (цагтай) / шинжилж. */
export function AnswerStatus({
  state,
  answerSeconds,
  analysis,
}: {
  state: InterviewState
  answerSeconds: number
  analysis: Analysis | null
}) {
  const t = useTranslations('interview')
  if (state === 'processing' && analysis) return <Analyzing analysis={analysis} />
  if (state === 'processing')
    return (
      <Chip>
        <Loader2 size={16} className="animate-spin" />
        {t('statusPreparing')}
      </Chip>
    )
  if (state === 'aiSpeaking') return <Chip>{t('statusAsking')}</Chip>
  if (state === 'listening')
    return (
      <Chip tone="rec">
        <span className="size-2 animate-pulse rounded-full bg-white" />
        {t('statusYourTurn')} · {mmss(answerSeconds)}
      </Chip>
    )
  return null
}
