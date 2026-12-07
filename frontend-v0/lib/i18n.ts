import { getRequestConfig } from 'next-intl/server'
import { getMessages } from '@/messages'

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale
  const locale = requested === 'en' ? 'en' : 'mn'
  return { locale, messages: getMessages(locale), timeZone: 'Asia/Ulaanbaatar' }
})
