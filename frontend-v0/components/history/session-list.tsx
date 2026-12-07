'use client'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowUpRight } from 'lucide-react'
import type { InterviewSession } from '@/types'
import { LocalDate } from './local-date'
export function SessionList({ sessions }: { sessions: InterviewSession[] }) {
  const locale = useLocale()
  const d = useTranslations('dashboard')
  const h = useTranslations('history')
  const p = useTranslations('profession')
  const ty = useTranslations('types')
  const c = useTranslations('common')
  return (
    <div className="overflow-hidden">
      <div className="hidden grid-cols-[1.2fr_1.2fr_1fr_.8fr_.6fr_1fr_24px] gap-3 border-y border-border bg-secondary/60 px-6 py-3 text-xs font-medium text-muted-foreground lg:grid">
        <span>{d('date')}</span>
        <span>{d('profession')}</span>
        <span>{d('type')}</span>
        <span>{h('duration')}</span>
        <span>{d('score')}</span>
        <span>{d('status')}</span>
        <span />
      </div>
      {sessions.map((s) => (
        <Link
          key={s.id}
          href={`/${locale}/results/${s.id}`}
          className="flex flex-col gap-2 border-b border-border px-5 py-4 text-sm last:border-0 hover:bg-secondary/60 lg:grid lg:grid-cols-[1.2fr_1.2fr_1fr_.8fr_.6fr_1fr_24px] lg:items-center lg:gap-3 lg:px-6"
        >
          <span className="font-medium">
            <LocalDate date={s.date} locale={locale} />
          </span>
          <span className="text-muted-foreground">{p(s.profession)}</span>
          <span className="text-muted-foreground">{ty(s.type)}</span>
          <span className="text-muted-foreground">
            {s.duration} {c('min')}
          </span>
          <span className="font-semibold text-primary">{s.score}</span>
          <span className="w-fit rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-primary">
            {d('completed')}
          </span>
          <ArrowUpRight size={16} className="hidden text-muted-foreground lg:block" />
        </Link>
      ))}
    </div>
  )
}
