'use client'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { errorText } from '@/lib/services'
import { authFormSchema, type SignupValues } from '@/lib/schemas/auth'
import { professions } from '@/lib/defaults'
import { useApp } from '@/components/layout/providers'
import { GoogleButton, googleEnabled } from './google-button'

export function AuthPage({ signup = false }: { signup?: boolean }) {
  const t = useTranslations('auth')
  const p = useTranslations('profession')
  const c = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const { auth, login, signup: register, googleLogin } = useApp()
  const [busy, setBusy] = useState(false)
  const form = useForm<SignupValues>({
    resolver: zodResolver(authFormSchema(signup)),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirm: '',
      remember: false,
      profession: 'general',
      status: 'student',
    },
  })
  const password = form.watch('password')
  const strength = Math.min(
    4,
    Number(password.length >= 8) +
      Number(/[A-Z]/.test(password)) +
      Number(/[0-9]/.test(password)) +
      Number(/[^a-zA-Z0-9]/.test(password)),
  )
  useEffect(() => {
    if (auth === 'authed') router.replace(`/${locale}/dashboard`)
  }, [auth, locale, router])
  async function submit(values: SignupValues) {
    setBusy(true)
    try {
      if (signup)
        await register({
          name: values.name.trim(),
          email: values.email,
          password: values.password,
          profession: values.profession,
          status: values.status,
        })
      else await login(values.email, values.password, values.remember)
      router.push(`/${locale}/dashboard`)
    } catch (e) {
      toast.error(errorText(e))
      setBusy(false)
    }
  }
  async function google(credential: string) {
    setBusy(true)
    try {
      await googleLogin(credential)
      router.push(`/${locale}/dashboard`)
    } catch (e) {
      toast.error(errorText(e))
      setBusy(false)
    }
  }
  const error = (name: keyof SignupValues) =>
    form.formState.errors[name] && (
      <span role="alert" className="text-xs text-destructive">
        {name === 'confirm' ? t('mismatch') : t('invalid')}
      </span>
    )
  return (
    <main className="min-h-screen bg-background lg:grid lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-primary p-12 text-primary-foreground lg:flex">
        <Link href={`/${locale}/dashboard`} className="flex items-center gap-2 text-2xl font-bold">
          <Sparkles /> MockMate.
        </Link>
        <div>
          <p className="text-sm font-bold tracking-widest">{t('welcome')}</p>
          <h1 className="mt-5 max-w-lg text-5xl font-bold leading-tight">{t('tagline')}</h1>
          <p className="mt-5 max-w-md leading-7 opacity-80">{t('brandText')}</p>
        </div>
        <p className="text-sm opacity-70">© MockMate</p>
      </div>
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md">
          <Link
            href={`/${locale}/dashboard`}
            className="flex items-center gap-2 text-xl font-bold lg:hidden"
          >
            <Sparkles className="text-primary" /> MockMate.
          </Link>
          <h1 className="mt-8 text-3xl font-bold">{signup ? t('signup') : t('login')}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {signup ? t('createText') : t('welcomeText')}
          </p>
          <form
            onSubmit={form.handleSubmit(submit)}
            className="mt-6 flex flex-col gap-4"
            noValidate
          >
            {signup && (
              <label className="field">
                {t('name')}
                <input
                  {...form.register('name')}
                  className="input"
                  aria-invalid={!!form.formState.errors.name}
                />
                {error('name')}
              </label>
            )}
            <label className="field">
              {t('email')}
              <input
                type="email"
                autoComplete="email"
                {...form.register('email')}
                className="input"
                aria-invalid={!!form.formState.errors.email}
              />
              {error('email')}
            </label>
            <label className="field">
              {t('password')}
              <input
                type="password"
                autoComplete={signup ? 'new-password' : 'current-password'}
                {...form.register('password')}
                className="input"
                aria-invalid={!!form.formState.errors.password}
              />
              {error('password')}
              {signup && (
                <>
                  <span className="flex gap-1" aria-hidden="true">
                    {[1, 2, 3, 4].map((n) => (
                      <span
                        key={n}
                        className={`h-1 flex-1 rounded-full ${n <= strength ? 'bg-primary' : 'bg-secondary'}`}
                      />
                    ))}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t('strength')}: {strength}/4
                  </span>
                </>
              )}
            </label>
            {signup && (
              <>
                <label className="field">
                  {t('confirm')}
                  <input
                    type="password"
                    autoComplete="new-password"
                    {...form.register('confirm')}
                    className="input"
                    aria-invalid={!!form.formState.errors.confirm}
                  />
                  {error('confirm')}
                </label>
                <label className="field">
                  {t('profession')}
                  <select className="input" {...form.register('profession')}>
                    {professions.map((value) => (
                      <option key={value} value={value}>
                        {p(value)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  {t('status')}
                  <select className="input" {...form.register('status')}>
                    <option value="student">{t('student')}</option>
                    <option value="graduate">{t('graduate')}</option>
                    <option value="intern">{t('intern')}</option>
                  </select>
                </label>
              </>
            )}
            {!signup && (
              <div className="flex items-center justify-between gap-2 text-sm">
                <label className="flex min-h-11 items-center gap-2">
                  <input type="checkbox" {...form.register('remember')} />
                  {t('remember')}
                </label>
                <button
                  type="button"
                  onClick={() => toast.info(t('uiOnly'))}
                  className="min-h-11 text-primary"
                >
                  {t('forgot')}
                </button>
              </div>
            )}
            <button disabled={busy} className="btn btn-primary">
              {busy ? c('loading') : signup ? t('signup') : t('login')} <ArrowRight size={16} />
            </button>
            {googleEnabled ? (
              <GoogleButton signup={signup} onCredential={google} onError={(e) => toast.error(errorText(e))} />
            ) : (
              <button type="button" onClick={() => toast.info(t('uiOnly'))} className="btn btn-outline">
                {t('google')}
              </button>
            )}
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {signup ? t('haveAccount') : t('noAccount')}{' '}
            <Link
              href={`/${locale}/${signup ? 'login' : 'signup'}`}
              className="font-semibold text-primary"
            >
              {signup ? t('login') : t('signup')}
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}
