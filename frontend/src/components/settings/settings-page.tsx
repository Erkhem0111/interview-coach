'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import { toast } from 'sonner'
import { useApp } from '@/components/layout/providers'
import { LocaleSwitch } from '@/components/layout/locale-switch'
import { ProfileSettings } from './profile-settings'
import { errorText } from '@/lib/services'
import type { Level, Locale } from '@/types'

const tabs = ['profile', 'appearance', 'interview', 'notifications', 'account'] as const
type Tab = (typeof tabs)[number]
export function SettingsPage() {
  const t = useTranslations('settings')
  const c = useTranslations('common')
  const i = useTranslations('interview')
  const types = useTranslations('types')
  const locale = useLocale()
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const { settings, setSettings, logout, removeAccount } = useApp()
  const [tab, setTab] = useState<Tab>('profile')
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [confirmDelete, setConfirmDelete] = useState(false)
  useEffect(() => {
    if (navigator.mediaDevices?.enumerateDevices)
      void navigator.mediaDevices
        .enumerateDevices()
        .then(setDevices)
        .catch(() => setDevices([]))
  }, [])
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t('subtitle')}</p>
      </div>
      <label className="sr-only" htmlFor="settings-tab">
        {t('title')}
      </label>
      <select
        id="settings-tab"
        className="input sm:hidden"
        value={tab}
        onChange={(e) => setTab(e.target.value as Tab)}
      >
        {tabs.map((value) => (
          <option key={value} value={value}>
            {t(value)}
          </option>
        ))}
      </select>
      <div className="flex flex-col gap-6 sm:flex-row">
        <nav aria-label={t('title')} className="hidden w-48 shrink-0 flex-col gap-1 sm:flex">
          {tabs.map((value) => (
            <button
              key={value}
              onClick={() => setTab(value)}
              aria-current={tab === value ? 'page' : undefined}
              className={`min-h-11 rounded-xl px-4 text-left text-sm font-medium ${tab === value ? 'bg-accent text-primary' : 'text-muted-foreground hover:bg-secondary'}`}
            >
              {t(value)}
            </button>
          ))}
        </nav>
        <section className="card min-w-0 flex-1 p-5 sm:p-7">
          {tab === 'profile' && <ProfileSettings />}
          {tab === 'appearance' && (
            <div className="flex flex-col gap-5">
              <div>
                <h2 className="font-semibold">{t('theme')}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t('themeDesc')}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {(['light', 'dark', 'system'] as const).map((value) => (
                  <button
                    key={value}
                    onClick={() => setTheme(value)}
                    aria-pressed={theme === value}
                    className={`min-h-24 rounded-xl border p-4 text-left text-sm font-medium ${theme === value ? 'border-primary bg-accent text-primary' : 'border-border'}`}
                  >
                    <span className="mb-3 block h-6 rounded-md border border-border bg-secondary" />
                    {t(value)}
                  </button>
                ))}
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">{t('uiLanguage')}</p>
                <LocaleSwitch />
              </div>
            </div>
          )}
          {tab === 'interview' && (
            <div className="flex max-w-xl flex-col gap-5">
              <h2 className="font-semibold">{t('interview')}</h2>
              <label className="field-label">
                {t('interviewLanguage')}
                <select
                  className="input"
                  value={settings.interviewLanguage}
                  onChange={(e) =>
                    setSettings({ ...settings, interviewLanguage: e.target.value as Locale })
                  }
                >
                  <option value="mn">{c('mongolian')}</option>
                  <option value="en">{c('english')}</option>
                </select>
              </label>
              <label className="field-label">
                {t('defaultDuration')}
                <select
                  className="input"
                  value={settings.duration}
                  onChange={(e) => setSettings({ ...settings, duration: Number(e.target.value) })}
                >
                  {[10, 20, 30].map((value) => (
                    <option key={value} value={value}>
                      {value} {c('min')}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                {t('defaultLevel')}
                <select
                  className="input"
                  value={settings.level}
                  onChange={(e) => setSettings({ ...settings, level: e.target.value as Level })}
                >
                  {(['internship', 'entry', 'junior'] as const).map((value) => (
                    <option key={value} value={value}>
                      {types(value)}
                    </option>
                  ))}
                </select>
              </label>
              {(['defaultCamera', 'defaultMic'] as const).map((key, index) => (
                <label key={key} className="field-label">
                  {index === 0 ? i('camera') : i('mic')}
                  <select
                    className="input"
                    value={settings[key]}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                  >
                    <option value="">{t('deviceDefault')}</option>
                    {devices
                      .filter(
                        (device) => device.kind === (index === 0 ? 'videoinput' : 'audioinput'),
                      )
                      .map((device) => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || t('deviceDefault')}
                        </option>
                      ))}
                  </select>
                </label>
              ))}
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={settings.captions}
                  onChange={(e) => setSettings({ ...settings, captions: e.target.checked })}
                />
                {t('autoCaptions')}
              </label>
            </div>
          )}
          {tab === 'notifications' && (
            <div className="flex flex-col gap-4">
              <h2 className="font-semibold">{t('notifications')}</h2>
              {(['notifications', 'reminders'] as const).map((key) => (
                <label key={key} className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={settings[key]}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                  />
                  {key === 'notifications' ? t('emailNotifications') : t('practiceReminders')}
                </label>
              ))}
            </div>
          )}
          {tab === 'account' && (
            <div className="flex flex-col items-start gap-4">
              <h2 className="font-semibold">{t('account')}</h2>
              <button className="btn btn-outline" onClick={() => toast.info(t('demo'))}>
                {t('password')}
              </button>
              <button
                className="btn btn-outline"
                onClick={() => {
                  logout()
                  router.push(`/${locale}/login`)
                }}
              >
                {t('logout')}
              </button>
              <button
                className="btn btn-outline text-destructive"
                onClick={() => setConfirmDelete(true)}
              >
                {t('delete')}
              </button>
              {confirmDelete && (
                <div
                  role="alertdialog"
                  aria-modal="true"
                  aria-labelledby="delete-title"
                  className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-4"
                >
                  <div className="card flex w-full max-w-md flex-col gap-4 p-6">
                    <h2 id="delete-title" className="font-bold">
                      {t('delete')}
                    </h2>
                    <p className="text-sm text-muted-foreground">{t('deleteText')}</p>
                    <div className="flex justify-end gap-3">
                      <button className="btn btn-outline" onClick={() => setConfirmDelete(false)}>
                        {c('cancel')}
                      </button>
                      <button
                        className="btn btn-primary"
                        onClick={async () => {
                          setConfirmDelete(false)
                          try {
                            await removeAccount()
                            router.push(`/${locale}/login`)
                          } catch (e) {
                            toast.error(errorText(e))
                          }
                        }}
                      >
                        {t('delete')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
