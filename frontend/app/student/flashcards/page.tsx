'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import DashboardLayout from '@/components/DashboardLayout'
import { getAuthToken } from '@/lib/api'

export default function StudentFlashcardsPage() {
  const router = useRouter()

  useEffect(() => {
    const token = getAuthToken()
    if (!token) {
      router.push('/login')
      return
    }
  }, [router])

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-10">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-4">Thẻ ghi nhớ</h1>
          <p className="text-slate-600 dark:text-slate-400">Tính năng đang được phát triển.</p>
        </div>
      </div>
    </DashboardLayout>
  )
}
