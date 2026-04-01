'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { getBook, type Book } from '@/lib/api'

const ReaderShell = dynamic(
  () => import('@/components/reader/ReaderShell').then((m) => m.ReaderShell),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-r-transparent mb-4" />
          <p className="text-slate-600 dark:text-slate-400 font-semibold">Đang tải trình xem PDF…</p>
        </div>
      </div>
    ),
  }
)

/** URL API proxy PDF — path ngắn, không có "preview"/"pdf" để giảm bị extension chặn. */
const pdfProxyPath = (id: number) => `/api/staff/books/${id}/v`

export default function StaffBookPreviewPage() {
  const params = useParams()
  const bookId = parseInt(params.id as string)
  const [book, setBook] = useState<Book | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!bookId || isNaN(bookId)) {
      setLoading(false)
      setError('Invalid book ID')
      return
    }

    const load = async () => {
      try {
        setLoading(true)
        setError(null)
        const data = await getBook(bookId)
        setBook(data)
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Không thể tải sách')
        setBook(null)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [bookId])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-r-transparent mb-4" />
          <p className="text-slate-600 font-semibold">Đang tải...</p>
        </div>
      </div>
    )
  }

  if (error || !book) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="text-center space-y-4">
          <p className="text-slate-700 font-semibold">{error || 'Không tìm thấy sách.'}</p>
          <Link
            href="/staff/books"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-extrabold transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Quay lại My Books
          </Link>
        </div>
      </div>
    )
  }

  const hasPdf = !!book.file_path
  const pdfUrl = hasPdf ? pdfProxyPath(bookId) : null

  return (
    <div className="flex flex-col h-full min-h-[calc(100vh-8rem)] -mt-2">
      <div className="flex items-center gap-4 mb-4 flex-shrink-0 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/staff/books"
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 hover:text-slate-800 transition-colors shrink-0"
            title="Quay lại My Books"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <h2 className="text-lg font-extrabold text-slate-900 truncate">{book.title}</h2>
        </div>
        {(book.category?.name || book.subject?.name) && (
          <span className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-700 dark:text-slate-300 text-xs font-semibold">
            {book.category?.name ?? book.subject?.name}
          </span>
        )}
      </div>

      <div className="flex-1 min-h-0 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        {!hasPdf ? (
          <div className="h-full min-h-[400px] flex items-center justify-center">
            <div className="text-center text-slate-600">
              <p className="mb-4 font-semibold">File PDF không khả dụng.</p>
              <Link href="/staff/books" className="btn-link">
                Quay lại My Books
              </Link>
            </div>
          </div>
        ) : pdfUrl ? (
          <ReaderShell src={pdfUrl} className="min-h-[600px]" />
        ) : null}
      </div>
    </div>
  )
}
