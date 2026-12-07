'use client'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { useApp } from '@/components/layout/providers'
import { LocalDate } from '@/components/history/local-date'
import { STAR_KEYS, starAverages, starOf } from '@/lib/results'
import { QuestionFeedback } from './question-feedback'
import { SummaryCards } from './summary-cards'

export function ResultsPage({ id }: { id: string }) {
  const t = useTranslations('results')
  const c = useTranslations('common')
  const locale = useLocale()
  const app = useApp()
  const session = app.sessions.find((item) => item.id === id)
  const answers = session?.answers ?? []
  if (!session || answers.length === 0)
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4 py-16 text-center">
        <h1 className="text-2xl font-bold">{t('notFoundTitle')}</h1>
        <p className="text-sm text-muted-foreground">{t('notFoundText')}</p>
        <Link href={`/${locale}/upload`} className="btn btn-primary mx-auto">
          <RotateCcw size={16} />
          {t('retry')}
        </Link>
      </div>
    )
  const evals = answers.map(starOf).filter((e) => e !== null)
  const points = evals.reduce((sum, e) => sum + e.total, 0)
  const maxPoints = evals.reduce((sum, e) => sum + e.max_total, 0)
  const avgs = starAverages(answers)
  const weakest = avgs ? STAR_KEYS.reduce((a, b) => (avgs[b] < avgs[a] ? b : a)) : null
  const tips = {
    situation: t('tipSituation'),
    task: t('tipTask'),
    action: t('tipAction'),
    result: t('tipResult'),
  }
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-7">
      <div>
        <p className="text-xs font-bold tracking-widest text-primary">MOCKMATE / {t('overall')}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t('subtitle')}</p>
      </div>
      <section className="card flex flex-wrap items-center gap-8 p-7">
        <div className="flex size-32 shrink-0 items-center justify-center rounded-full border-[10px] border-primary bg-accent">
          <div className="text-center">
            <p className="text-3xl font-bold">{session.score}</p>
            <p className="text-xs text-muted-foreground">/ 100</p>
          </div>
        </div>
        <div className="max-w-xl">
          <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">
            {answers.length} {t('answered')} · {session.duration} {c('min')} ·{' '}
            <LocalDate date={session.date} locale={locale} />
          </span>
          <h2 className="mt-4 text-xl font-bold">
            {maxPoints > 0 ? `${t('points')}: ${points} / ${maxPoints}` : t('evalNone')}
          </h2>
          {avgs && weakest && (
            <div className="mt-3 text-sm leading-6">
              <p className="font-semibold">{t('focusTitle')}</p>
              {avgs[weakest] >= 1.5 ? (
                <p className="text-muted-foreground">{t('focusAllGood')}</p>
              ) : (
                <>
                  <p className="text-muted-foreground">
                    {t('focusLine', { part: t(weakest), avg: avgs[weakest].toFixed(1) })}
                  </p>
                  <p className="text-muted-foreground">{tips[weakest]}</p>
                </>
              )}
            </div>
          )}
        </div>
      </section>
      <SummaryCards answers={answers} />
      <QuestionFeedback answers={answers} />
      <details className="card p-6">
        <summary className="cursor-pointer font-semibold">{t('transcript')}</summary>
        <div className="mt-4 flex flex-col gap-3">
          {(session.transcript ?? []).map((message) => (
            <p key={message.id} className="text-sm leading-6">
              <strong>{message.role === 'ai' ? t('interviewer') : t('yourAnswer')}:</strong>{' '}
              {message.text}
            </p>
          ))}
        </div>
      </details>
      <div className="flex flex-wrap gap-3">
        <Link href={`/${locale}/upload`} className="btn btn-primary">
          <RotateCcw size={16} />
          {t('retry')}
        </Link>
        <Link href={`/${locale}/dashboard`} className="btn btn-outline">
          {t('dashboard')} <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  )
}
