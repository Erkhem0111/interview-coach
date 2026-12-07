'use client'
import { useLocale } from 'next-intl'
import { usePathname, useRouter } from 'next/navigation'
import { Globe } from 'lucide-react'
export function LocaleSwitch() {
  const locale = useLocale()
  const path = usePathname()
  const router = useRouter()
  function change(next: string) {
    localStorage.setItem('mockmate-locale', next)
    router.push(path.replace(/^\/(mn|en)/, `/${next}`))
  }
  return (
    <label className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-foreground hover:bg-secondary">
      <Globe size={17} className="text-muted-foreground" />
      <span className="sr-only">Language</span>
      <select
        aria-label="Language"
        value={locale}
        onChange={(event) => change(event.target.value)}
        className="min-h-11 bg-transparent outline-none"
      >
        <option value="mn">MN</option>
        <option value="en">EN</option>
      </select>
    </label>
  )
}
