'use client'
import Link from 'next/link'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Search } from 'lucide-react'
import { useApp } from '@/components/layout/providers'
import { professions } from '@/lib/mock/data'
import { SessionList } from './session-list'
const subscribe = () => () => {}
export function HistoryPage() {
  const d = useTranslations('dashboard')
  const t = useTranslations('history')
  const c = useTranslations('common')
  const p = useTranslations('profession')
  const ty = useTranslations('types')
  const locale = useLocale()
  const { sessions } = useApp()
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [profession, setProfession] = useState('all')
  const [range, setRange] = useState('all')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(0)
  const client = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
  const filtered = useMemo(
    () =>
      sessions
        .filter(
          (s) =>
            p(s.profession).toLowerCase().includes(query.toLowerCase()) &&
            (type === 'all' || s.type === type) &&
            (profession === 'all' || s.profession === profession) &&
            (range === 'all' ||
              (range === 'low'
                ? s.score < 60
                : range === 'mid'
                  ? s.score >= 60 && s.score < 80
                  : s.score >= 80)),
        )
        .sort((a, b) =>
          sort === 'highest'
            ? b.score - a.score
            : sort === 'oldest'
              ? Date.parse(a.date) - Date.parse(b.date)
              : Date.parse(b.date) - Date.parse(a.date),
        ),
    [sessions, query, type, profession, range, sort, p],
  )
  const pages = Math.max(1, Math.ceil(filtered.length / 5))
  const chart = [...sessions]
    .reverse()
    .map((s) => ({
      date: client
        ? new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(
            new Date(s.date),
          )
        : s.date.slice(0, 10),
      score: s.score,
    }))
  return (
    <div className="flex flex-col gap-7">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t('subtitle')}</p>
      </div>
      <section className="card p-6">
        <h2 className="font-bold">{t('chart')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('chartDesc')}</p>
        <div className="mt-5 h-52 w-full" role="img" aria-label={t('chartDesc')}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chart} margin={{ left: -20, right: 10 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
              />
              <YAxis
                domain={[0, 100]}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
              />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="score"
                stroke="var(--primary)"
                strokeWidth={3}
                dot={{ r: 4, fill: 'var(--primary)' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="card overflow-hidden">
        <div className="flex flex-col gap-4 p-6">
          <h2 className="font-bold">{t('list')}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="relative">
              <Search size={16} className="absolute left-3 top-3.5 text-muted-foreground" />
              <input
                aria-label={t('search')}
                className="field pl-9"
                placeholder={t('search')}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(0)
                }}
              />
            </label>
            <select
              aria-label={t('filterType')}
              className="field"
              value={type}
              onChange={(e) => {
                setType(e.target.value)
                setPage(0)
              }}
            >
              <option value="all">
                {t('filterType')}: {c('all')}
              </option>
              {(['behavioral', 'role', 'mixed'] as const).map((x) => (
                <option key={x} value={x}>
                  {ty(x)}
                </option>
              ))}
            </select>
            <select
              aria-label={t('filterProfession')}
              className="field"
              value={profession}
              onChange={(e) => {
                setProfession(e.target.value)
                setPage(0)
              }}
            >
              <option value="all">
                {t('filterProfession')}: {c('all')}
              </option>
              {professions.map((x) => (
                <option key={x} value={x}>
                  {p(x)}
                </option>
              ))}
            </select>
            <select
              aria-label={t('scoreRange')}
              className="field"
              value={range}
              onChange={(e) => {
                setRange(e.target.value)
                setPage(0)
              }}
            >
              <option value="all">
                {t('scoreRange')}: {c('all')}
              </option>
              <option value="low">0–59</option>
              <option value="mid">60–79</option>
              <option value="high">80–100</option>
            </select>
            <select
              aria-label={t('sort')}
              className="field"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value)
                setPage(0)
              }}
            >
              <option value="newest">{t('newest')}</option>
              <option value="oldest">{t('oldest')}</option>
              <option value="highest">{t('highest')}</option>
            </select>
          </div>
        </div>
        {filtered.length ? (
          <>
            <SessionList sessions={filtered.slice(page * 5, page * 5 + 5)} />
            <div className="flex items-center justify-between gap-3 p-5 text-sm">
              <button
                disabled={page === 0}
                className="btn btn-outline disabled:opacity-50"
                onClick={() => setPage(page - 1)}
              >
                {t('previous')}
              </button>
              <span>{t('page', { current: page + 1, total: pages })}</span>
              <button
                disabled={page >= pages - 1}
                className="btn btn-outline disabled:opacity-50"
                onClick={() => setPage(page + 1)}
              >
                {t('next')}
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <h3 className="font-semibold">{t('empty')}</h3>
            <p className="text-sm text-muted-foreground">{t('emptyDesc')}</p>
            <Link className="btn btn-primary" href={`/${locale}/upload`}>
              {d('newInterview')}
            </Link>
          </div>
        )}
      </section>
    </div>
  )
}
