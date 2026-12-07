'use client'
import { NextIntlClientProvider } from 'next-intl'
import type { enMessages } from '@/messages'

export function I18nProvider({
  children,
  locale,
  messages,
}: {
  children: React.ReactNode
  locale: 'mn' | 'en'
  messages: typeof enMessages
}) {
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ulaanbaatar">
      {children}
    </NextIntlClientProvider>
  )
}
