'use client'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowRight, CheckCircle2, FileText, LoaderCircle, UploadCloud } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/components/layout/providers'
import { analyzeCV, errorText } from '@/lib/services'
import { professions } from '@/lib/defaults'
import type { InterviewSession } from '@/types'
export function UploadPage() {
  const t = useTranslations('upload')
  const c = useTranslations('common')
  const p = useTranslations('profession')
  const ty = useTranslations('types')
  const locale = useLocale()
  const router = useRouter()
  const { cv, setCV, setup: savedSetup, setSetup, settings } = useApp()
  const [setup, setDraft] = useState(() => ({
    ...savedSetup,
    duration: settings.duration,
    level: settings.level,
    language: settings.interviewLanguage,
  }))
  const [loading, setLoading] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  async function upload(file?: File) {
    if (!file) return
    if (!/\.(pdf|docx)$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
      toast.error(t('invalid'))
      return
    }
    setLoading(true)
    try {
      setCV(await analyzeCV(file))
      toast.success(t('extracted'))
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      setLoading(false)
    }
  }
  function update<K extends keyof InterviewSession>(key: K, value: InterviewSession[K]) {
    setDraft({ ...setup, [key]: value })
  }
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-7">
      <div>
        <p className="text-xs font-bold tracking-widest text-primary">MOCKMATE / {t('step1')}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t('subtitle')}</p>
      </div>
      <div className="flex flex-wrap gap-3 text-sm font-semibold">
        <span className="rounded-full bg-accent px-4 py-2 text-primary">1. {t('step1')}</span>
        <span className="rounded-full bg-secondary px-4 py-2 text-muted-foreground">
          2. {t('step2')}
        </span>
        <span className="rounded-full bg-secondary px-4 py-2 text-muted-foreground">
          3. {t('step3')}
        </span>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="text-lg font-bold">{t('cardTitle')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('cardDesc')}</p>
          <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              void upload(event.dataTransfer.files[0])
            }}
            className="mt-6 flex min-h-56 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-primary/25 bg-accent/40 p-6 text-center"
          >
            <input
              ref={input}
              type="file"
              accept=".pdf,.docx"
              className="sr-only"
              aria-label={t('browse')}
              onChange={(event) => void upload(event.target.files?.[0])}
            />
            {loading ? (
              <>
                <LoaderCircle className="animate-spin text-primary" size={32} />
                <p className="mt-4 text-sm font-semibold">{t('analyzing')}</p>
              </>
            ) : (
              <>
                <span className="flex size-14 items-center justify-center rounded-2xl bg-card text-primary">
                  <UploadCloud size={26} />
                </span>
                <p className="mt-4 text-sm font-semibold">{t('drop')}</p>
                <button
                  onClick={() => input.current?.click()}
                  className="min-h-11 text-sm font-semibold text-primary"
                >
                  {t('browse')}
                </button>
                <p className="text-xs text-muted-foreground">{t('fileTypes')}</p>
              </>
            )}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{t('optional')}</p>
          {cv && (
            <div className="mt-5 rounded-xl bg-secondary p-4">
              <div className="flex items-center gap-3">
                <FileText className="text-primary" size={20} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{cv.name}</span>
                <CheckCircle2 className="text-primary" size={18} />
              </div>
              <p className="mt-4 text-xs font-bold uppercase text-muted-foreground">
                {t('skills')}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {cv.skills.map((s) => (
                  <span key={s} className="rounded-full bg-card px-3 py-1 text-xs">
                    {s}
                  </span>
                ))}
              </div>
              <p className="mt-4 text-xs font-bold uppercase text-muted-foreground">
                {t('education')}
              </p>
              <p className="mt-2 text-sm">{cv.education}</p>
              <p className="mt-4 text-xs font-bold uppercase text-muted-foreground">
                {t('projects')}
              </p>
              <p className="mt-2 text-sm">{[...cv.projects, ...cv.experience].join(' · ')}</p>
            </div>
          )}
        </section>
        <section className="card p-6">
          <h2 className="text-lg font-bold">{t('setup')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('setupDesc')}</p>
          <div className="mt-6 flex flex-col gap-4">
            <label className="label">
              {t('profession')}
              <select
                className="field mt-2"
                value={setup.profession}
                onChange={(e) =>
                  update('profession', e.target.value as InterviewSession['profession'])
                }
              >
                {professions.map((x) => (
                  <option key={x} value={x}>
                    {p(x)}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">
                {t('level')}
                <select
                  className="field mt-2"
                  value={setup.level}
                  onChange={(e) => update('level', e.target.value as InterviewSession['level'])}
                >
                  {(['internship', 'entry', 'junior'] as const).map((x) => (
                    <option key={x} value={x}>
                      {ty(x)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="label">
                {t('type')}
                <select
                  className="field mt-2"
                  value={setup.type}
                  onChange={(e) => update('type', e.target.value as InterviewSession['type'])}
                >
                  {(['behavioral', 'role', 'mixed'] as const).map((x) => (
                    <option key={x} value={x}>
                      {ty(x)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="label">
                {t('duration')}
                <select
                  className="field mt-2"
                  value={setup.duration}
                  onChange={(e) => update('duration', Number(e.target.value))}
                >
                  {[10, 20, 30].map((x) => (
                    <option key={x} value={x}>
                      {x} {c('min')}
                    </option>
                  ))}
                </select>
              </label>
              <label className="label">
                {t('language')}
                <select
                  className="field mt-2"
                  value={setup.language}
                  onChange={(e) => update('language', e.target.value as 'mn' | 'en')}
                >
                  <option value="mn">{c('mongolian')}</option>
                  <option value="en">{c('english')}</option>
                </select>
              </label>
            </div>
            <button
              onClick={() => {
                const id = crypto.randomUUID()
                setSetup({ ...setup, id })
                router.push(`/${locale}/interview/${id}`)
              }}
              className="btn btn-primary mt-2 w-full"
            >
              {t('start')} <ArrowRight size={17} />
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
