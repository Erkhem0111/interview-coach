'use client'
import { useTranslations } from 'next-intl'
import type { AnswerResult } from '@/lib/api'
import { STAR_KEYS, bodySummary, speechSummary, starAverages } from '@/lib/results'

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl bg-secondary p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function SummaryCards({ answers }: { answers: AnswerResult[] }) {
  const t = useTranslations('results')
  const star = starAverages(answers)
  const speech = speechSummary(answers)
  const body = bodySummary(answers)
  const pace = {
    slow: t('paceSlow'),
    optimal: t('paceOptimal'),
    fast: t('paceFast'),
    insufficient: t('paceInsufficient'),
  }[speech.pace]
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card p-6">
        <h2 className="text-lg font-bold">{t('starTitle')}</h2>
        {star ? (
          <div className="mt-4 flex flex-col gap-4">
            {STAR_KEYS.map((key) => (
              <div key={key}>
                <div className="flex justify-between text-sm font-semibold">
                  <span>{t(key)}</span>
                  <span>{star[key].toFixed(1)} / 2</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(star[key] / 2) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">{t('evalNone')}</p>
        )}
      </section>
      <section className="card p-6">
        <h2 className="text-lg font-bold">{t('speechTitle')}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Stat label={t('wpm')} value={`${speech.wpm}`} hint={`${t('wpmUnit')} · ${pace}`} />
          <Stat label={t('pauses')} value={`${speech.pauses}`} hint={t('pausesHint')} />
          <Stat label={t('longestPause')} value={`${speech.longestPause} ${t('sec')}`} />
          <Stat label={t('speechRatio')} value={`${speech.speechRatio}%`} />
        </div>
        {speech.fillers.length > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            {t('fillers')}: {speech.fillers.map(([word, n]) => `"${word}" ×${n}`).join(', ')}
          </p>
        )}
      </section>
      <section className="card p-6">
        <h2 className="text-lg font-bold">{t('bodyTitle')}</h2>
        {body ? (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Stat label={t('eyeContact')} value={`${body.eyeContact}%`} />
            <Stat label={t('faceVisible')} value={`${body.faceVisible}%`} />
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">{t('bodyNone')}</p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">{t('bodyPrivacy')}</p>
      </section>
    </div>
  )
}
