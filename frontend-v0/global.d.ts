import type { enMessages } from './messages'

declare module 'next-intl' {
  interface AppConfig {
    Locale: 'mn' | 'en'
    Messages: typeof enMessages
  }
}
