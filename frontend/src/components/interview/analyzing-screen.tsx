'use client'
import { Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'

/** Бүх асуулт дууссаны дараа үлдсэн шинжилгээг хүлээх дэлгэц. Явц нь бодит (шинжлэгдсэн / нийт хариулт). */
export function AnalyzingScreen({ done, total }: { done: number; total: number }) {
  const t = useTranslations('interview')
  const percent = total > 0 ? Math.round((100 * done) / total) : 0
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#1e1f29] px-5 text-center text-white">
      <div className="relative flex size-36 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-[#6258d8]/30" />
        <span className="absolute inset-3 animate-pulse rounded-full bg-[#6258d8]/30" />
        <span className="absolute inset-0 animate-spin rounded-full border-4 border-white/10 border-t-[#aaa3ff]" />
        <Sparkles size={44} className="relative text-[#aaa3ff]" />
      </div>
      <div>
        <h1 className="text-2xl font-bold">{t('analyzingAllTitle')}</h1>
        <p className="mt-2 max-w-md text-sm text-white/60">{t('analyzingAllDesc')}</p>
      </div>
      {total > 0 && (
        <div className="w-72">
          <div
            className="h-2 rounded-full bg-white/10"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-[#aaa3ff] transition-all" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-2 text-xs text-white/60">{t('analyzedCount', { done, total })}</p>
        </div>
      )}
    </div>
  )
}
