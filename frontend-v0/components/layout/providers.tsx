'use client'
import { createContext, useContext, useState } from 'react'
import { ThemeProvider } from 'next-themes'
import { Toaster } from 'sonner'
import { defaultSettings, mockUser, sessions as initialSessions } from '@/lib/mock/data'
import type { CVFile, InterviewSession, Settings, User } from '@/types'
interface AppContextValue {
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
}
const AppContext = createContext<AppContextValue | null>(null)
export function Providers({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState(mockUser)
  const [cv, setCV] = useState<CVFile | null>(null)
  const [settings, setSettings] = useState(defaultSettings)
  const [sessions, setSessions] = useState(initialSessions)
  const [setup, setSetup] = useState<InterviewSession>({
    ...initialSessions[0],
    id: 'practice',
    status: 'inProgress',
  })
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <AppContext.Provider
        value={{
          user,
          setUser,
          cv,
          setCV,
          settings,
          setSettings,
          sessions,
          setup,
          setSetup,
          addSession: (session) => setSessions((old) => [session, ...old]),
        }}
      >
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
