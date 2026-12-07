import { I18nProvider } from '@/components/layout/i18n-provider'
import { notFound } from 'next/navigation'
import { Providers } from '@/components/layout/providers'
import { getMessages } from '@/messages'
export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (locale !== 'mn' && locale !== 'en') notFound()
  return (
    <I18nProvider locale={locale} messages={getMessages(locale)}>
      <Providers>{children}</Providers>
    </I18nProvider>
  )
}
