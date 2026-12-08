'use client'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { ThemeProvider } from 'next-themes'
import { Toaster, toast } from 'sonner'
import { defaultSettings, defaultSetup, emptyUser } from '@/lib/defaults'
import { getToken, setToken } from '@/lib/auth-token'
import * as api from '@/lib/services'
import type { CVFile, InterviewSession, Settings, User } from '@/types'

type AuthStatus = 'loading' | 'guest' | 'authed' | 'offline'

interface AppContextValue {
  auth: AuthStatus
  user: User
  setUser: (user: User) => void
  cv: CVFile | null
  setCV: (cv: CVFile | null) => void
  settings: Settings
  setSettings: (settings: Settings) => void
  sessions: InterviewSession[]
  addSession: (session: InterviewSession) => void
  setup: InterviewSession
  setSetup: (session: InterviewSession) => void
  login: (email: string, password: string, remember: boolean) => Promise<void>
  signup: (input: api.SignupInput) => Promise<void>
  googleLogin: (credential: string) => Promise<void>
  logout: () => void
  removeAccount: () => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

export function Providers({ children }: { children: React.ReactNode }) {
  const [auth, setAuth] = useState<AuthStatus>('loading')
  const [user, setUserState] = useState<User>(emptyUser)
  const [cv, setCV] = useState<CVFile | null>(null)
  const [settings, setSettingsState] = useState<Settings>(defaultSettings)
  const [sessions, setSessions] = useState<InterviewSession[]>([])
  const [setup, setSetup] = useState<InterviewSession>(defaultSetup)

  /** Нэвтэрсэн хэрэглэгчийн мэдээлэл, түүхийг бүгдийг нь ачаалсны дараа л "authed" болгоно (хуудас хоосон флаш хийхгүй). */
  const enter = useCallback(async (account: api.Account) => {
    let history: InterviewSession[] = []
    try {
      history = await api.listSessions()
    } catch (e) {
      toast.error(api.errorText(e))
    }
    setUserState(account.user)
    setSettingsState(account.settings)
    setSessions(history)
    setSetup((old) => ({
      ...old,
      profession: account.user.profession,
      level: account.settings.level,
      duration: account.settings.duration,
      language: account.settings.interviewLanguage,
    }))
    setAuth('authed')
  }, [])

  const bootstrap = useCallback(async () => {
    if (!getToken()) return setAuth('guest')
    try {
      await enter(await api.fetchMe())
    } catch (e) {
      if (e instanceof api.ApiError && e.status === 0) return setAuth('offline')
      setToken(null) // хүчингүй болсон token
      setAuth('guest')
    }
  }, [enter])

  useEffect(() => {
    const id = setTimeout(() => void bootstrap(), 0) // localStorage зөвхөн browser-т байна
    return () => clearTimeout(id)
  }, [bootstrap])

  const reset = useCallback(() => {
    setToken(null)
    setUserState(emptyUser)
    setSettingsState(defaultSettings)
    setSessions([])
    setCV(null)
    setSetup(defaultSetup)
    setAuth('guest')
  }, [])

  const value: AppContextValue = {
    auth,
    user,
    cv,
    setCV,
    settings,
    sessions,
    setup,
    setSetup,
    setUser: (next) => {
      const prev = user
      setUserState(next)
      api.updateProfile(next).catch((e) => {
        setUserState(prev)
        toast.error(api.errorText(e))
      })
    },
    setSettings: (next) => {
      const prev = settings
      setSettingsState(next)
      api.saveSettings(next).catch((e) => {
        setSettingsState(prev)
        toast.error(api.errorText(e))
      })
    },
    addSession: (session) => {
      setSessions((old) => [session, ...old.filter((s) => s.id !== session.id)])
      api.saveSession(session).catch((e) => toast.error(api.errorText(e)))
    },
    login: async (email, password, remember) => {
      const account = await api.login(email, password)
      setToken(account.token ?? null, remember)
      await enter(account)
    },
    signup: async (input) => {
      const account = await api.signup(input)
      setToken(account.token ?? null, true)
      await enter(account)
    },
    googleLogin: async (credential) => {
      const account = await api.loginWithGoogle(credential)
      setToken(account.token ?? null, true)
      await enter(account)
    },
    logout: reset,
    removeAccount: async () => {
      await api.deleteAccount()
      reset()
    },
  }

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <AppContext.Provider value={value}>
        {children}
        <Toaster richColors />
      </AppContext.Provider>
    </ThemeProvider>
  )
}

export function useApp() {
  const value = useContext(AppContext)
  if (!value) throw new Error('App provider missing')
  return value
}
