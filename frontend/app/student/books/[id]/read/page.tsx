'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import DashboardLayout from '@/components/DashboardLayout'
import { ReaderShell } from '@/components/reader/ReaderShell'
import {
  getAuthToken,
  getBook,
  getStudioCacheStatus,
  prefetchStudio,
  updateReadingProgress,
} from '@/lib/api'
import { StudioPanel } from '@/components/studio/StudioPanel'

const ONBOARDING_STORAGE_KEY = 'meded_reader_onboarding_seen'
const STUDIO_W_KEY = 'meded_reader_studio_width_px'
const STUDIO_W_DEFAULT = 400
const STUDIO_W_MIN = 280
const STUDIO_W_MAX = 640

export default function StudentReadPage() {
  const params = useParams()
  const router = useRouter()
  const bookId = parseInt(params.id as string)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [showModeHelp, setShowModeHelp] = useState(false)
  const [studioCollapsed, setStudioCollapsed] = useState(false)
  const [studioWidthPx, setStudioWidthPx] = useState(STUDIO_W_DEFAULT)
  const [bookTitle, setBookTitle] = useState<string | null>(null)
  const [selectedTextForStudio, setSelectedTextForStudio] = useState('')
  const [studioCacheStatus, setStudioCacheStatus] = useState<{ flashcard: boolean; quiz: boolean }>({
    flashcard: false,
    quiz: false,
  })
  useEffect(() => {
    try {
      const w = typeof window !== 'undefined' && localStorage.getItem(STUDIO_W_KEY)
      if (w) {
        const n = parseInt(w, 10)
        if (Number.isFinite(n)) setStudioWidthPx(Math.min(STUDIO_W_MAX, Math.max(STUDIO_W_MIN, n)))
      }
    } catch {
      /* ignore */
    }
  }, [])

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

    getBook(bookId)
      .then((b) => setBookTitle(b.title || null))
      .catch(() => setBookTitle(null))

    void prefetchStudio(bookId).catch(() => {})
    const poll = () => {
      getStudioCacheStatus(bookId)
        .then((s) => setStudioCacheStatus({ flashcard: s.flashcard.ready, quiz: s.quiz.ready }))
        .catch(() => {})
    }
    poll()
    const id = window.setInterval(poll, 8000)

    setReady(true)
    return () => window.clearInterval(id)
  }, [bookId, router])

  const dismissOnboarding = useCallback(() => {
    try {
      if (typeof window !== 'undefined') localStorage.setItem(ONBOARDING_STORAGE_KEY, '1')
    } catch {
      /* ignore */
    }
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
    [bookId],
  )

  useEffect(() => {
    return () => {
      if (progressTimeoutRef.current) clearTimeout(progressTimeoutRef.current)
    }
  }, [])

  const beginResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startW = studioWidthPx
    const onMove = (ev: MouseEvent) => {
      const delta = startX - ev.clientX
      setStudioWidthPx(Math.min(STUDIO_W_MAX, Math.max(STUDIO_W_MIN, startW + delta)))
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      setStudioWidthPx((w) => {
        try {
          localStorage.setItem(STUDIO_W_KEY, String(w))
        } catch {
          /* ignore */
        }
        return w
      })
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [studioWidthPx])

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
  const titleShort =
    bookTitle && bookTitle.length > 56 ? `${bookTitle.slice(0, 54)}…` : bookTitle || `Sách #${bookId}`

  return (
    <DashboardLayout>
      <div className="flex flex-col h-[calc(100vh-4rem)] bg-slate-50 dark:bg-slate-950">
        <header className="shrink-0 flex items-center gap-3 px-3 sm:px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm">
          <Link
            href="/student/my-books"
            className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 font-semibold text-sm shrink-0"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span className="hidden sm:inline">Sách của tôi</span>
          </Link>
          <div className="h-6 w-px bg-slate-200 dark:bg-slate-700 shrink-0" aria-hidden />
          <h1 className="flex-1 min-w-0 text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
            {titleShort}
          </h1>
          <button
            type="button"
            onClick={() => setStudioCollapsed((prev) => !prev)}
            className="shrink-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 text-xs sm:text-sm font-semibold transition-colors"
          >
            {studioCollapsed ? 'Mở công cụ' : 'Ẩn panel'}
          </button>
        </header>

        <div className="flex-1 min-h-0 flex gap-0 p-2 sm:p-3">
          <div className="flex-1 min-w-0 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 shadow-inner">
            {pdfSrc ? (
              <ReaderShell
                src={pdfSrc}
                className="h-full bg-slate-100 dark:bg-slate-900"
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

          {!studioCollapsed && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Kéo để chỉnh độ rộng panel công cụ"
              onMouseDown={beginResize}
              className="w-2 shrink-0 cursor-col-resize flex items-center justify-center rounded-md mx-0.5 hover:bg-blue-200/70 dark:hover:bg-blue-900/40 bg-slate-200/60 dark:bg-slate-800/80 transition-colors select-none"
            >
              <span className="text-slate-400 dark:text-slate-500 text-xs font-bold leading-none">⋮</span>
            </div>
          )}

          <StudioPanel
            bookId={bookId}
            sourceText={selectedTextForStudio}
            collapsed={studioCollapsed}
            onToggleCollapsed={() => setStudioCollapsed((prev) => !prev)}
            widthPx={studioWidthPx}
            cacheStatus={studioCacheStatus}
          />
        </div>

        {studioCollapsed && (
          <button
            type="button"
            onClick={() => setStudioCollapsed(false)}
            className="fixed z-40 bottom-6 right-4 sm:right-6 flex items-center gap-2 pl-4 pr-5 py-3 rounded-full bg-blue-600 text-white text-sm font-bold shadow-lg shadow-blue-600/30 hover:bg-blue-700 transition-colors"
          >
            <span aria-hidden>✨</span>
            Công cụ học
          </button>
        )}
      </div>
    </DashboardLayout>
  )
}
