'use client'
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import type { Analysis } from '@/hooks/useInterviewEngine'
import type { InterviewState } from '@/types'

const RECOMMENDED_SECONDS = 60
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** Дуусгасны дараах хүлээлтийн хувь. Сервер явцыг мэдэгддэггүй тул тооцоолсон хугацаагаар (estimate) явна. */
function AnalysisProgress({ analysis }: { analysis: Analysis }) {
  const t = useTranslations('interview')
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setElapsed((Date.now() - analysis.startedAt) / 1000), 500)
    return () => clearInterval(id)
  }, [analysis.startedAt])
  const percent = Math.min(95, Math.round((100 * elapsed) / analysis.estimate))
  const left = Math.max(0, Math.round(analysis.estimate - elapsed))
  return (
    <div className="w-72 rounded-2xl bg-black/60 px-4 py-3 text-xs backdrop-blur">
      <div className="flex justify-between font-semibold">
        <span>{t('analyzing')}</span>
        <span>{percent}%</span>
      </div>
      <div
        className="mt-2 h-1.5 rounded-full bg-white/15"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full rounded-full bg-[#aaa3ff] transition-all" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-white/60">
        {left > 0 ? t('analyzingLeft', { seconds: left }) : t('analyzingLong')}
      </p>
    </div>
  )
}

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
  if (state === 'processing' && analysis) return <AnalysisProgress analysis={analysis} />
  if (state !== 'listening') return null
  const over = answerSeconds >= RECOMMENDED_SECONDS
  return (
    <div className="rounded-2xl bg-black/60 px-4 py-2 text-center text-xs backdrop-blur">
      <p className="flex items-center justify-center gap-2 text-sm font-semibold">
        <span className={`size-2 animate-pulse rounded-full ${over ? 'bg-amber-400' : 'bg-[#d84f58]'}`} />
        <span className={over ? 'text-amber-300' : ''}>
          {mmss(answerSeconds)} / {mmss(RECOMMENDED_SECONDS)}
        </span>
      </p>
      <p className="mt-1 text-white/60">{over ? t('answerLong') : t('answerHint')}</p>
    </div>
  )
}
