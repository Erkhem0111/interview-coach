'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
export default function Home() {
  const router = useRouter()
  useEffect(() => {
    const saved = localStorage.getItem('mockmate-locale')
    router.replace(`/${saved === 'en' ? 'en' : 'mn'}/dashboard`)
  }, [router])
  return null
}
