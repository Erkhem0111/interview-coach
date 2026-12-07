import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-inter' })
export const metadata: Metadata = {
  title: 'MockMate — Interview practice, made personal',
  description: 'A friendly space to prepare for your next interview.',
}
export const viewport: Viewport = { themeColor: '#f8f9fc', colorScheme: 'light dark' }
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="mn" className="bg-background" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>{children}</body>
    </html>
  )
}
