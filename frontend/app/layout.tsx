import type { Metadata } from 'next'
import './globals.css'
import { ThemeProvider } from '@/lib/ThemeProvider'
import ThemeScript from '@/components/ThemeScript'

export const metadata: Metadata = {
  title: 'MedEd Hub — Nền tảng giáo trình y khoa',
  description: 'Đăng nhập để truy cập thư viện giáo trình, học tập và công cụ hỗ trợ dành cho sinh viên và cán bộ.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>
        <ThemeScript />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}
