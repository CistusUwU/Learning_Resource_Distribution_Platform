'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import DashboardLayout from '@/components/DashboardLayout'
import BookCover from '@/components/BookCover'
import { getUserLibrary, getAuthToken, removeAuthToken, type UserLibraryItem } from '@/lib/api'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

function coverUrl(path: string | undefined | null): string {
  if (!path || path.startsWith('http')) return path || ''
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`
}

export default function StudentMyBooksPage() {
  const router = useRouter()
  const [items, setItems] = useState<UserLibraryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const token = getAuthToken()
    if (!token) {
      router.push('/login')
      return
    }

    const load = async () => {
      try {
        setLoading(true)
        setError(null)
        const data = await getUserLibrary()
        setItems(data || [])
      } catch (e: any) {
        setError(e?.message || 'Không thể tải thư viện')
        setItems([])
        if (e?.message?.includes('token') || e?.message?.includes('auth')) {
          removeAuthToken()
          router.push('/login')
        }
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [router])

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-4 lg:p-10 flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4" />
            <p className="text-slate-600 dark:text-slate-400 font-semibold">Đang tải thư viện...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-10">
        <div className="space-y-6 pb-10">
          {/* Header */}
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
              Sách của tôi
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
              Giáo trình bạn đã mua và có thể đọc
            </p>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl px-4 py-3 text-red-700 dark:text-red-300 font-semibold">
              {error}
            </div>
          )}

          {items.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-16 text-center">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                <svg className="w-10 h-10 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
                Chưa có sách nào
              </h2>
              <p className="text-slate-500 dark:text-slate-400 mb-6 max-w-md mx-auto">
                Mua sách từ thư viện để bắt đầu đọc và học tập.
              </p>
              <Link
                href="/student/store"
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-bold text-sm shadow-lg transition-all active:scale-95"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                Khám phá thư viện
              </Link>
            </div>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                {items.length} sách
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-xl transition-all"
                  >
                    <Link href={`/student/books/${item.book.id}/read`} className="block">
                      <div className="aspect-[3/4] relative bg-slate-100 dark:bg-slate-700">
                        <BookCover
                          src={coverUrl(item.book.thumbnail_url)}
                          alt={item.book.title}
                          className="w-full h-full object-cover"
                          title={item.book.title}
                        />
                        {item.book.category && (
                          <div className="absolute top-2 left-2 bg-blue-600 text-white px-2.5 py-1 rounded-full text-[10px] font-bold uppercase">
                            {item.book.category.name}
                          </div>
                        )}
                        {/* Progress overlay */}
                        <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-slate-900/30">
                          <div
                            className="h-full bg-blue-500 transition-all"
                            style={{ width: `${Math.min(100, item.progress)}%` }}
                          />
                        </div>
                      </div>
                      <div className="p-4">
                        <h3 className="font-bold text-slate-900 dark:text-slate-100 line-clamp-2 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                          {item.book.title}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 line-clamp-1">
                          {item.book.author}
                        </p>
                        <div className="mt-3 flex items-center justify-between text-xs">
                          <span className="text-slate-500 dark:text-slate-400">
                            {item.progress}% đã đọc
                          </span>
                          <span className="text-slate-400 dark:text-slate-500">
                            Mua {formatDate(item.purchase_date)}
                          </span>
                        </div>
                      </div>
                    </Link>
                    <div className="px-4 pb-4">
                      <Link
                        href={`/student/books/${item.book.id}/read`}
                        className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                        Đọc sách
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
