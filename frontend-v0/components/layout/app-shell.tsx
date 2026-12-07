'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import {
  Bell,
  ChevronDown,
  CircleHelp,
  LayoutDashboard,
  Menu,
  MessagesSquare,
  Plus,
  Settings,
  Sparkles,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { useApp } from './providers'
import { LocaleSwitch } from './locale-switch'
const links = [
  { href: 'dashboard', icon: LayoutDashboard },
  { href: 'upload', icon: Plus },
  { href: 'history', icon: MessagesSquare },
  { href: 'settings', icon: Settings },
] as const
export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations('nav')
  const locale = useLocale()
  const path = usePathname()
  const { user } = useApp()
  const [open, setOpen] = useState(false)
  if (path.includes('/interview/')) return <>{children}</>
  const sidebar = (
    <div className="flex h-full flex-col bg-card">
      <Link href={`/${locale}/dashboard`} className="flex h-20 items-center gap-2.5 px-6">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Sparkles size={19} />
        </span>
        <span className="sidebar-text text-xl font-bold tracking-tight">
          MockMate<span className="text-primary">.</span>
        </span>
      </Link>
      <div className="flex flex-1 flex-col gap-2 px-3">
        <p className="sidebar-text px-3 pb-2 pt-5 text-[11px] font-bold tracking-widest text-muted-foreground">
          {t('workspace')}
        </p>
        {links.map(({ href, icon: Icon }) => (
          <Link
            key={href}
            onClick={() => setOpen(false)}
            href={`/${locale}/${href}`}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium ${path.includes(`/${href}`) ? 'bg-accent text-primary' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
          >
            <Icon size={19} className="shrink-0" />
            <span className="sidebar-text">{t(href)}</span>
          </Link>
        ))}
        <div className="sidebar-text mt-auto mb-5 rounded-2xl bg-secondary p-4">
          <CircleHelp size={20} className="mb-3 text-primary" />
          <p className="text-sm font-semibold">{t('help')}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{t('helpText')}</p>
          <Link
            href={`/${locale}/settings`}
            className="mt-3 inline-block text-xs font-semibold text-primary"
          >
            {t('helpLink')} →
          </Link>
        </div>
      </div>
    </div>
  )
  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 hidden w-[240px] border-r border-border lg:block">
        {sidebar}
      </aside>
      <aside className="tablet-sidebar fixed inset-y-0 left-0 hidden w-[72px] border-r border-border sm:block lg:hidden">
        {sidebar}
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 flex bg-foreground/40 sm:hidden">
          <aside className="w-72 max-w-[85vw]">{sidebar}</aside>
          <button
            onClick={() => setOpen(false)}
            aria-label={t('menu')}
            className="m-3 flex size-11 items-center justify-center rounded-full bg-card"
          >
            <X size={20} />
          </button>
        </div>
      )}
      <div className="sm:ml-[72px] lg:ml-[240px]">
        <header className="flex h-20 items-center justify-between border-b border-border bg-card px-4 sm:px-7 lg:px-10">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setOpen(true)}
              className="flex size-11 items-center justify-center rounded-xl hover:bg-secondary sm:hidden"
              aria-label={t('menu')}
            >
              <Menu size={20} />
            </button>
            <div className="hidden text-sm text-muted-foreground md:block">
              {t('workspace')} <span className="mx-2">/</span>{' '}
              <span className="font-medium text-foreground">
                {t(links.find((item) => path.includes(`/${item.href}`))?.href || 'dashboard')}
              </span>
            </div>
            <Link href={`/${locale}/dashboard`} className="font-bold sm:hidden">
              MockMate<span className="text-primary">.</span>
            </Link>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <LocaleSwitch />
            <button
              aria-label={t('notifications')}
              className="flex size-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-secondary"
            >
              <Bell size={19} />
            </button>
            <div className="h-8 w-px bg-border" />
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-full bg-accent text-sm font-bold text-primary">
                {user.name.slice(0, 1)}
              </div>
              <div className="hidden text-sm lg:block">
                <p className="font-semibold">{user.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{t('student')}</p>
              </div>
              <ChevronDown size={15} className="hidden text-muted-foreground lg:block" />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] p-4 sm:p-7 lg:p-10">{children}</main>
      </div>
    </div>
  )
}
