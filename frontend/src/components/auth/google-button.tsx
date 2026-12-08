'use client'
import { useEffect, useRef } from 'react'
import { useLocale } from 'next-intl'

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ''
const SCRIPT = 'https://accounts.google.com/gsi/client'

type GoogleId = {
  initialize: (config: { client_id: string; callback: (r: { credential: string }) => void }) => void
  renderButton: (el: HTMLElement, options: Record<string, unknown>) => void
}
const gsi = () => (window as unknown as { google?: { accounts: { id: GoogleId } } }).google?.accounts.id

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (gsi()) return resolve()
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`)
    const el = existing ?? Object.assign(document.createElement('script'), { src: SCRIPT, async: true })
    el.addEventListener('load', () => resolve())
    el.addEventListener('error', () => reject(new Error('Google script ачаалагдсангүй')))
    if (!existing) document.head.appendChild(el)
  })
}

export const googleEnabled = CLIENT_ID !== ''

/** Google-ийн албан ёсны "Sign in with Google" товч. Client ID тохируулаагүй бол харагдахгүй. */
export function GoogleButton({
  signup,
  onCredential,
  onError,
}: {
  signup: boolean
  onCredential: (credential: string) => void
  onError: (e: unknown) => void
}) {
  const locale = useLocale()
  const box = useRef<HTMLDivElement>(null)
  // callback-уудыг ref-д хадгалж, товчийг дахин зурахгүйгээр хамгийн сүүлийнхийг дуудна
  const handlers = useRef({ onCredential, onError })
  useEffect(() => {
    handlers.current = { onCredential, onError }
  })
  useEffect(() => {
    if (!googleEnabled) return
    let cancelled = false
    loadScript()
      .then(() => {
        const id = gsi()
        if (cancelled || !id || !box.current) return
        id.initialize({ client_id: CLIENT_ID, callback: (r) => handlers.current.onCredential(r.credential) })
        id.renderButton(box.current, {
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          width: Math.min(400, box.current.clientWidth || 400),
          text: signup ? 'signup_with' : 'signin_with',
          locale,
        })
      })
      .catch((e) => handlers.current.onError(e))
    return () => {
      cancelled = true
    }
  }, [signup, locale])
  if (!googleEnabled) return null
  return <div ref={box} className="flex min-h-11 w-full justify-center" />
}
