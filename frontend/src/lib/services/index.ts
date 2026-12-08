// Backend-ийн бүртгэл, түүх, CV endpoint-ууд. Ярилцлагын endpoint-ууд (/answer, /tts, ...) нь lib/api.ts-д.
import { API_URL } from '@/lib/api'
import { getToken } from '@/lib/auth-token'
import type { CVFile, InterviewSession, Profession, Settings, User } from '@/types'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export type Account = { user: User; settings: Settings; token?: string }
export type SignupInput = {
  name: string
  email: string
  password: string
  profession: Profession
  status: string
}

async function request<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let body = init.body
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(init.json)
  }
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers, body })
  } catch {
    throw new ApiError(0, 'Серверт холбогдож чадсангүй. Backend ажиллаж байгаа эсэхийг шалгана уу.')
  }
  if (!res.ok) {
    let detail: unknown
    try {
      detail = (await res.json()).detail
    } catch {}
    const message =
      typeof detail === 'string'
        ? detail
        : res.status === 422
          ? 'Оруулсан мэдээлэл буруу байна.'
          : `Алдаа гарлаа (${res.status}).`
    throw new ApiError(res.status, message)
  }
  return res.status === 204 ? (undefined as T) : res.json()
}

export const signup = (input: SignupInput) => request<Account>('/auth/signup', { method: 'POST', json: input })
export const login = (email: string, password: string) =>
  request<Account>('/auth/login', { method: 'POST', json: { email, password } })
export const loginWithGoogle = (credential: string) =>
  request<Account>('/auth/google', { method: 'POST', json: { credential } })
export const fetchMe = () => request<Account>('/me')
export const updateProfile = (user: User) => request<User>('/me', { method: 'PUT', json: user })
export const saveSettings = (settings: Settings) =>
  request<Settings>('/me/settings', { method: 'PUT', json: settings })
export const changePassword = (current: string, next: string) =>
  request<void>('/me/password', { method: 'PUT', json: { current, new: next } })
export const deleteAccount = () => request<void>('/me', { method: 'DELETE' })

export const listSessions = () => request<InterviewSession[]>('/sessions')
export const saveSession = (session: InterviewSession) =>
  request<InterviewSession>('/sessions', { method: 'POST', json: session })
export const deleteSession = (id: string) => request<void>(`/sessions/${id}`, { method: 'DELETE' })

export async function analyzeCV(file: File): Promise<CVFile> {
  const form = new FormData()
  form.append('file', file)
  return request<CVFile>('/cv/analyze', { method: 'POST', body: form })
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e))
