'use client'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import {
  ArrowDownToLine,
  ArrowRight,
  Award,
  BriefcaseBusiness,
  CalendarDays,
  FileText,
  Flame,
  Lightbulb,
  Play,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { useApp } from '@/components/layout/providers'
import { SessionList } from '@/components/history/session-list'
export function Dashboard() {
  const t = useTranslations('dashboard')
  const locale = useLocale()
  const { user, sessions, cv } = useApp()
  const dates = new Set(sessions.map((session) => session.date.slice(0, 10)))
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  let streak = 0
  if (!dates.has(today.toISOString().slice(0, 10))) today.setUTCDate(today.getUTCDate() - 1)
  while (dates.has(today.toISOString().slice(0, 10))) {
    streak++
    today.setUTCDate(today.getUTCDate() - 1)
  }
  const stats = [
    {
      label: t('total'),
      value: sessions.length,
      unit: t('times'),
      note: t('consistent'),
      icon: BriefcaseBusiness,
    },
    {
      label: t('average'),
      value: Math.round(sessions.reduce((sum, s) => sum + s.score, 0) / (sessions.length || 1)),
      unit: '/ 100',
      note: t('keepGoing'),
      icon: TrendingUp,
    },
    {
      label: t('best'),
      value: Math.max(0, ...sessions.map((s) => s.score)),
      unit: '/ 100',
      note: t('keepGoing'),
      icon: Award,
    },
    { label: t('streak'), value: streak, unit: t('days'), note: t('consistent'), icon: Flame },
  ]
  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold tracking-[0.16em] text-primary">{t('eyebrow')}</p>
          <h1 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">
            {t('greeting', { name: user.name.split(' ')[0] })}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">{t('subtitle')}</p>
        </div>
        <Link href={`/${locale}/upload`} className="btn btn-primary">
          <Play size={16} fill="currentColor" />
          {t('newInterview')}
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, unit, note, icon: Icon }) => (
          <div key={label} className="card p-5">
            <div className="flex items-start justify-between">
              <p className="text-sm font-medium text-muted-foreground">{label}</p>
              <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
                <Icon size={19} />
              </span>
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight">
                {new Intl.NumberFormat(locale).format(value)}
              </span>
              <span className="text-sm text-muted-foreground">{unit}</span>
            </div>
            <p className="mt-3 text-xs font-medium text-muted-foreground">{note}</p>
          </div>
        ))}
      </div>
      <section className="relative overflow-hidden rounded-2xl bg-[#5650bd] px-6 py-8 text-white sm:px-9 sm:py-9">
        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-bold tracking-[0.17em] text-white/70">{t('heroTag')}</p>
          <h2 className="mt-3 max-w-md text-balance text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
            {t('heroTitle')}
          </h2>
          <p className="mt-3 max-w-md text-sm leading-6 text-white/80">{t('heroText')}</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link
              href={`/${locale}/upload`}
              className="btn bg-white text-[#5650bd] hover:bg-white/90"
            >
              {t('heroButton')} <ArrowRight size={16} />
            </Link>
            <span className="text-xs text-white/70">{t('heroFoot')}</span>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="absolute -bottom-10 right-12 hidden h-52 w-60 rotate-[-8deg] rounded-3xl border border-white/20 bg-white/10 p-5 md:block"
        >
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-white/20">
              <Sparkles size={20} />
            </div>
            <div className="h-2 w-24 rounded-full bg-white/30" />
          </div>
          <div className="mt-6 h-2 w-40 rounded-full bg-white/30" />
          <div className="mt-3 h-2 w-32 rounded-full bg-white/20" />
          <div className="mt-6 flex gap-2">
            <div className="h-8 w-24 rounded-lg bg-white/20" />
            <div className="h-8 w-14 rounded-lg bg-white/10" />
          </div>
        </div>
      </section>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="card min-w-0">
          <div className="flex items-start justify-between gap-3 p-5 sm:p-6">
            <div>
              <h2 className="font-bold">{t('recent')}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t('recentDesc')}</p>
            </div>
            <Link
              href={`/${locale}/history`}
              className="flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
            >
              {t('viewAll')} <ArrowRight size={15} />
            </Link>
          </div>
          <SessionList sessions={sessions.slice(0, 3)} />
        </section>
        <div className="flex flex-col gap-5">
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">{t('cv')}</h2>
              <FileText size={18} className="text-muted-foreground" />
            </div>
            <div className="mt-5 flex items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                <FileText size={20} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{cv?.name || t('cvEmpty')}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {cv ? t('cvReady') : t('cvDesc')}
                </p>
              </div>
            </div>
            <Link href={`/${locale}/upload`} className="btn btn-outline mt-5 w-full">
              <ArrowDownToLine size={16} />
              {cv ? t('replace') : t('uploadCv')}
            </Link>
          </section>
          <section className="rounded-2xl border border-[#e5e1fb] bg-[#f2f0ff] p-5 text-[#25243a]">
            <Lightbulb size={21} className="text-[#6258d8]" />
            <p className="mt-3 text-[11px] font-bold tracking-widest text-[#6258d8]">{t('tip')}</p>
            <h2 className="mt-2 font-bold">{t('tipTitle')}</h2>
            <p className="mt-2 text-sm leading-6 text-[#686b80]">{t('tipText')}</p>
            <Link
              href={`/${locale}/upload`}
              className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#6258d8]"
            >
              {t('tipLink')} <ArrowRight size={15} />
            </Link>
          </section>
        </div>
      </div>
    </div>
  )
}
