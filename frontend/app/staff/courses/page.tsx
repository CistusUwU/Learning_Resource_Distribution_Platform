'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/**
 * My Courses feature removed. Redirect to staff dashboard.
 */
export default function StaffCoursesPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/staff')
  }, [router])
  return (
    <div className="flex items-center justify-center min-h-[40vh]">
      <p className="text-slate-500 dark:text-slate-400 font-semibold">Đang chuyển hướng...</p>
    </div>
  )
}
