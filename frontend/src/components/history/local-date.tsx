'use client'
import { useSyncExternalStore } from 'react'
const subscribe = () => () => {}
export function LocalDate({ date, locale }: { date: string; locale: string }) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
  return (
    <time dateTime={date}>
      {mounted
        ? new Intl.DateTimeFormat(locale === 'mn' ? 'mn-MN' : 'en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }).format(new Date(date))
        : date.slice(0, 10)}
    </time>
  )
}
