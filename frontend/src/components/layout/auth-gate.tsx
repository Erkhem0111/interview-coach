'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'
import { useApp } from './providers'

/** Нэвтрээгүй бол login руу чиглүүлнэ. Хэрэглэгчийн мэдээлэл ачаалагдтал хуудсыг харуулахгүй. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { auth } = useApp()
  const t = useTranslations('common')
  const router = useRouter()
  const locale = useLocale()
  useEffect(() => {
    if (auth === 'guest') router.replace(`/${locale}/login`)
  }, [auth, locale, router])
  if (auth === 'authed') return <>{children}</>
  if (auth === 'offline')
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-xl font-bold">{t('offlineTitle')}</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{t('offlineText')}</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          {t('retry')}
        </button>
      </div>
    )
  return (
    <div className="flex min-h-screen items-center justify-center" role="status" aria-label={t('loading')}>
      <Loader2 className="animate-spin text-primary" size={32} />
    </div>
  )
}
