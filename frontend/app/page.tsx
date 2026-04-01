'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { getAuthToken, getCurrentUser } from '@/lib/api'

export default function HomePage() {
  const router = useRouter()

  useEffect(() => {
    const redirect = async () => {
      const token = getAuthToken()
      if (!token) {
        router.replace('/login')
        return
      }

      try {
        const user = await getCurrentUser()
        if (user.role === 'STAFF' || user.isAdmin) {
          router.replace('/staff')
        } else {
          router.replace('/student')
        }
      } catch {
        router.replace('/login')
      }
    }

    redirect()
  }, [router])

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
      <div className="text-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
        <p className="text-slate-600 dark:text-slate-400">Đang chuyển hướng...</p>
      </div>
    </div>
  )
}
