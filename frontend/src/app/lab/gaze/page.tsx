import type { Metadata } from 'next'
import { GazeLab } from '@/components/lab/gaze-lab'

// Багийн дотоод хэрэгсэл: цэсэнд холбоосгүй, хайлтын системд индекслэхгүй.
export const metadata: Metadata = {
  title: 'Харцын дүрэм тааруулах — Interview Coach',
  robots: { index: false, follow: false },
}

export default function GazeLabPage() {
  return <GazeLab />
}
