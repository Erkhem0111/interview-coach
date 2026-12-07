'use client'
import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import { useApp } from '@/components/layout/providers'
import { professions } from '@/lib/mock/data'
import type { Profession } from '@/types'

export function ProfileSettings() {
  const t = useTranslations('settings')
  const c = useTranslations('common')
  const p = useTranslations('profession')
  const { user, setUser } = useApp()
  const [draft, setDraft] = useState(user)
  function photo(file?: File) {
    if (!file || !file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string')
        setDraft((value) => ({ ...value, avatar: reader.result as string }))
    }
    reader.readAsDataURL(file)
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        setUser(draft)
        toast.success(c('saved'))
      }}
      className="flex flex-col gap-5"
    >
      <div>
        <h2 className="font-semibold">{t('profileTitle')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('profileDesc')}</p>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex size-16 items-center justify-center overflow-hidden rounded-full bg-accent text-xl font-bold text-primary">
          {draft.avatar ? (
            <img src={draft.avatar} alt="" className="size-full object-cover" />
          ) : (
            draft.name.slice(0, 1)
          )}
        </div>
        <label className="btn btn-outline cursor-pointer">
          {t('avatar')}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => photo(event.target.files?.[0])}
          />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field-label">
          {t('name')}
          <input
            className="input"
            required
            maxLength={100}
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </label>
        <label className="field-label">
          {t('email')}
          <input
            className="input"
            type="email"
            required
            value={draft.email}
            onChange={(e) => setDraft({ ...draft, email: e.target.value })}
          />
        </label>
        <label className="field-label">
          {t('study')}
          <input
            className="input"
            maxLength={100}
            value={draft.study ?? ''}
            onChange={(e) => setDraft({ ...draft, study: e.target.value })}
          />
        </label>
        <label className="field-label">
          {t('profession')}
          <select
            className="input"
            value={draft.profession}
            onChange={(e) => setDraft({ ...draft, profession: e.target.value as Profession })}
          >
            {professions.map((value) => (
              <option key={value} value={value}>
                {p(value)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field-label">
        {t('bio')}
        <textarea
          className="input min-h-28"
          maxLength={500}
          value={draft.bio ?? ''}
          onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
        />
      </label>
      <button className="btn btn-primary self-start">{c('save')}</button>
    </form>
  )
}
