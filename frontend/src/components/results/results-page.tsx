'use client'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowRight, Copy, Download, RotateCcw, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/components/layout/providers'
import { LocalDate } from '@/components/history/local-date'
import { questionsMn, answerMn } from '@/lib/mock/questions.mn'
import { questionsEn, answerEn } from '@/lib/mock/questions.en'
import { QuestionFeedback } from './question-feedback'
import type { TranscriptMessage } from '@/types'

export function ResultsPage({ id }: { id: string }) {
  const t = useTranslations('results')
  const c = useTranslations('common')
  const p = useTranslations('profession')
  const locale = useLocale()
  const app = useApp()
  const session = app.sessions.find((item) => item.id === id) ?? app.setup
  const questions = session.language === 'mn' ? questionsMn : questionsEn
  const sample = session.language === 'mn' ? answerMn : answerEn
  const fallback: TranscriptMessage[] = questions.flatMap((text, index) => [
    { id: `q${index}`, role: 'ai' as const, text, timestamp: session.date },
    { id: `a${index}`, role: 'user' as const, text: sample, timestamp: session.date },
  ])
  const transcript = session.transcript ?? fallback
  const scores = [
    { key: 'communication', score: 86 },
    { key: 'knowledge', score: 78 },
    { key: 'confidence', score: 80 },
    { key: 'structure', score: 75 },
    { key: 'match', score: 84 },
  ] as const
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
            {p(session.profession)} · {session.duration} {c('min')} ·{' '}
            <LocalDate date={session.date} locale={locale} />
          </span>
          <h2 className="mt-4 text-xl font-bold">
            {t('great')} <Sparkles className="inline text-primary" size={20} />
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{t('summary')}</p>
          <p className="mt-2 text-sm text-muted-foreground">{c('demoNotice')}</p>
        </div>
      </section>
      <section>
        <h2 className="mb-4 text-lg font-bold">{t('breakdown')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {scores.map((s) => (
            <div key={s.key} className="card p-5">
              <p className="text-sm font-semibold">{t(s.key)}</p>
              <p className="mt-3 text-2xl font-bold">
                {s.score}
                <span className="text-sm font-normal text-muted-foreground"> / 100</span>
              </p>
              <div className="mt-3 h-2 rounded-full bg-secondary">
                <div className="h-full rounded-full bg-primary" style={{ width: `${s.score}%` }} />
              </div>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">{t('comment')}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="card p-6">
        <h2 className="text-lg font-bold">{t('issues')}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{t('studentTip')}</p>
        <div className="mt-5 rounded-xl bg-secondary p-4">
          <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">
            {t('suggestion')}
          </span>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold text-muted-foreground">{t('original')}</p>
              <p className="mt-2 text-sm">{t('issueOriginal')}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-muted-foreground">{t('suggested')}</p>
              <p className="mt-2 text-sm">{t('issueFix')}</p>
              <button
                onClick={() => {
                  void navigator.clipboard
                    .writeText(t('issueFix'))
                    .then(() => toast.success(t('copied')))
                }}
                className="mt-2 flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
              >
                <Copy size={15} /> {t('copied')}
              </button>
            </div>
          </div>
        </div>
      </section>
      <QuestionFeedback messages={transcript} sample={sample} />
      <details className="card p-6">
        <summary className="cursor-pointer font-semibold">{t('transcript')}</summary>
        <div className="mt-4 flex flex-col gap-3">
          {transcript.map((message) => (
            <p key={message.id} className="text-sm leading-6">
              <strong>{message.role === 'ai' ? t('interviewer') : t('answer')}:</strong>{' '}
              {message.text}
            </p>
          ))}
        </div>
      </details>
      <div className="flex flex-wrap gap-3">
        <button onClick={() => toast.info(t('downloadToast'))} className="btn btn-outline">
          <Download size={16} />
          {t('download')}
        </button>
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
