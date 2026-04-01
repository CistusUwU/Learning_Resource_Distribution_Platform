'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import DashboardLayout from '@/components/DashboardLayout'
import { getAuthToken, updateReadingProgress } from '@/lib/api'
import { StudioPanel } from '@/components/studio/StudioPanel'

const ReaderShell = dynamic(
  () => import('@/components/reader/ReaderShell').then((m) => m.ReaderShell),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-r-transparent mb-4" />
          <p className="text-slate-600 dark:text-slate-400 font-semibold">Đang tải trình đọc sách...</p>
        </div>
      </div>
    ),
  }
)

const ONBOARDING_STORAGE_KEY = 'meded_reader_onboarding_seen'

export default function StudentReadPage() {
  const params = useParams()
  const router = useRouter()
  const bookId = parseInt(params.id as string)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [showModeHelp, setShowModeHelp] = useState(false)
  const [studioCollapsed, setStudioCollapsed] = useState(false)
  const [selectedTextForStudio, setSelectedTextForStudio] = useState('')

  useEffect(() => {
    const token = getAuthToken()
    if (!token) {
      router.push('/login')
      return
    }

    if (isNaN(bookId) || bookId <= 0) {
      setError('Sách không hợp lệ')
      setReady(true)
      return
    }

    try {
      const seen = typeof window !== 'undefined' && localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1'
      setShowOnboarding(!seen)
    } catch {
      setShowOnboarding(false)
    }
    setReady(true)
  }, [bookId, router])

  const dismissOnboarding = useCallback(() => {
    try {
      if (typeof window !== 'undefined') localStorage.setItem(ONBOARDING_STORAGE_KEY, '1')
    } catch {}
    setShowOnboarding(false)
    setShowModeHelp(false)
  }, [])

  const openModeHelp = useCallback(() => setShowModeHelp(true), [])
  const progressTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleReaderStateChange = useCallback(
    (state: { currentPage: number; selectedText?: string }) => {
      if (state.currentPage < 1) return
      if (state.selectedText?.trim()) {
        setSelectedTextForStudio(state.selectedText.trim())
      }
      if (progressTimeoutRef.current) clearTimeout(progressTimeoutRef.current)
      progressTimeoutRef.current = setTimeout(() => {
        updateReadingProgress(bookId, state.currentPage).catch(() => {})
        progressTimeoutRef.current = null
      }, 1500)
    },
    [bookId]
  )

  useEffect(() => {
    return () => {
      if (progressTimeoutRef.current) clearTimeout(progressTimeoutRef.current)
    }
  }, [])

  if (!ready) {
    return (
      <DashboardLayout>
        <div className="p-4 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
        </div>
      </DashboardLayout>
    )
  }

  if (error) {
    return (
      <DashboardLayout>
        <div className="p-4 lg:p-10">
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl p-8 text-center">
            <p className="text-red-700 dark:text-red-300 font-semibold mb-4">{error}</p>
            <Link href="/student/my-books" className="btn-link">
              Quay lại Sách của tôi
            </Link>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const token = getAuthToken()
  const pdfSrc = token ? `/api/student/books/${bookId}/v?token=${encodeURIComponent(token)}` : null

  return (
    <DashboardLayout>
      <div className="flex flex-col h-[calc(100vh-4rem)]">
        <div className="flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 shrink-0">
          <Link
            href="/student/my-books"
            className="flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 font-semibold text-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Quay lại Sách của tôi
          </Link>
          <button
            type="button"
            onClick={() => setStudioCollapsed((prev) => !prev)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-600 text-sm font-semibold transition-colors"
          >
            {studioCollapsed ? 'Mở công cụ học' : 'Ẩn công cụ học'}
          </button>
        </div>
        <div className="flex-1 min-h-0 flex gap-3 p-3 bg-slate-100 dark:bg-slate-900/50">
          <div className="flex-1 min-w-0 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            {pdfSrc ? (
              <ReaderShell
                src={pdfSrc}
                className="h-full"
                onStateChange={handleReaderStateChange}
                onOpenHelp={openModeHelp}
              />
            ) : (
              <div className="p-8 text-center text-slate-600 dark:text-slate-400">Vui lòng đăng nhập để đọc sách.</div>
            )}

            {(showOnboarding || showModeHelp) && pdfSrc && (
              <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70">
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-md w-full p-6">
                  <h2 className="text-xl font-black text-slate-900 dark:text-slate-100 mb-2">Hai chế độ đọc</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                    Bạn có thể chuyển đổi ngay trên thanh công cụ khi đọc:
                  </p>
                  <ul className="space-y-3 mb-6 text-sm">
                    <li className="flex gap-3">
                      <span className="flex-shrink-0 w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                        Cuộn
                      </span>
                      <span className="text-slate-700 dark:text-slate-300">
                        <strong>Chế độ cuộn:</strong> cuộn dọc như tài liệu, xem nhiều trang liên tiếp.
                      </span>
                    </li>
                    <li className="flex gap-3">
                      <span className="flex-shrink-0 w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                        Sách
                      </span>
                      <span className="text-slate-700 dark:text-slate-300">
                        <strong>Chế độ sách:</strong> một trang một lần, dùng nút Trước/Sau hoặc phím A/D để lật trang.
                      </span>
                    </li>
                  </ul>
                  <p className="text-xs text-slate-500 dark:text-slate-500 mb-4">
                    Phím tắt: F - toàn màn hình, Esc - thoát, H - ẩn thanh công cụ.
                  </p>
                  <button
                    type="button"
                    onClick={dismissOnboarding}
                    className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-colors"
                  >
                    {showOnboarding ? 'Bắt đầu đọc' : 'Đã hiểu'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <StudioPanel
            bookId={bookId}
            sourceText={selectedTextForStudio}
            collapsed={studioCollapsed}
            onToggleCollapsed={() => setStudioCollapsed((prev) => !prev)}
          />
        </div>
      </div>
    </DashboardLayout>
  )
}
