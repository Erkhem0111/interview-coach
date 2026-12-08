'use client'
import { useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { InterviewState, TranscriptMessage } from '@/types'
export function Transcript({
  messages,
  state,
}: {
  messages: TranscriptMessage[]
  state: InterviewState
}) {
  const t = useTranslations('interview')
  const locale = useLocale()
  const [tab, setTab] = useState<'transcript' | 'notes'>('transcript')
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages, state])
  return (
    <aside className="flex h-full min-h-0 flex-col rounded-2xl bg-[#292a35] text-white">
      <div className="flex border-b border-white/10 px-4">
        <button
          onClick={() => setTab('transcript')}
          className={`min-h-14 flex-1 text-sm font-semibold ${tab === 'transcript' ? 'border-b-2 border-[#aaa3ff] text-white' : 'text-white/50'}`}
        >
          {t('transcript')}
        </button>
        <button
          onClick={() => setTab('notes')}
          className={`min-h-14 flex-1 text-sm font-semibold ${tab === 'notes' ? 'border-b-2 border-[#aaa3ff] text-white' : 'text-white/50'}`}
        >
          {t('notes')}
        </button>
      </div>
      {tab === 'notes' ? (
        <textarea
          aria-label={t('notes')}
          placeholder={t('notesPlaceholder')}
          className="m-4 min-h-48 flex-1 resize-none rounded-xl bg-white/5 p-4 text-sm outline-none placeholder:text-white/40"
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col gap-1.5 ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <span className="text-xs text-white/50">
                {m.role === 'ai' ? t('saraa') : t('you')} ·{' '}
                {new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(
                  new Date(m.timestamp),
                )}
              </span>
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-6 ${m.role === 'ai' ? 'bg-white/10' : 'bg-[#6258d8]'}`}
              >
                {m.text || '...'}
              </div>
            </div>
          ))}
          {state === 'processing' && <p className="text-xs text-white/50">{t('typing')}</p>}
          <div ref={end} />
        </div>
      )}
    </aside>
  )
}
