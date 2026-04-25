'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import DashboardLayout from '@/components/DashboardLayout'
import BookCover from '@/components/BookCover'
import {
  getStudentOrders,
  getAuthToken,
  removeAuthToken,
  getStudentCheckoutPath,
  type StudentOrder,
} from '@/lib/api'
import { publicUploadUrl } from '@/lib/publicUrl'

function formatVnd(value: string | number): string {
  const n = typeof value === 'string' ? parseFloat(value) : value
  return new Intl.NumberFormat('vi-VN').format(n) + ' ₫'
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusLabel(status: string | null): string {
  if (status === 'COMPLETED') return 'Đã thanh toán'
  if (status === 'PENDING') return 'Chờ thanh toán'
  if (status === 'FAILED') return 'Thất bại'
  return status || '—'
}

function statusTone(status: string | null): string {
  if (status === 'COMPLETED') return 'emerald'
  if (status === 'PENDING') return 'amber'
  if (status === 'FAILED') return 'red'
  return 'slate'
}

export default function StudentPurchaseHistoryPage() {
  const router = useRouter()
  const [orders, setOrders] = useState<StudentOrder[]>([])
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
        const data = await getStudentOrders()
        setOrders(Array.isArray(data) ? data : [])
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Không thể tải lịch sử mua hàng'
        setError(msg)
        setOrders([])
        if (msg === 'Unauthorized') {
          removeAuthToken()
          router.push('/login')
        }
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [router])

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-4 lg:p-10 flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4" />
            <p className="text-slate-600 dark:text-slate-400 font-semibold">Đang tải lịch sử mua hàng...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-10">
        <div className="max-w-4xl mx-auto space-y-6 pb-10">
          <div>
            <Link
              href="/student"
              className="btn-link inline-flex items-center gap-2 mb-3"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Về trang chủ
            </Link>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
              Đơn hàng &amp; thanh toán
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
              Gồm đơn chờ thanh toán và đơn đã hoàn tất. Nếu thanh toán VNPay lỗi hoặc bạn thoát giữa chừng, dùng nút &quot;Tiếp tục thanh toán&quot; bên dưới.
            </p>
          </div>

          {error && (
            <div className="rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-4 py-3 text-red-700 dark:text-red-300 text-sm font-semibold">
              {error}
            </div>
          )}

          {!error && orders.length === 0 && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-600 p-12 text-center">
              <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                <svg className="w-10 h-10 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-2">Chưa có đơn hàng</h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm mb-6 max-w-sm mx-auto">
                Chưa có đơn nào. Khi đặt hàng từ giỏ (kể cả đang chờ thanh toán), đơn sẽ xuất hiện tại đây để bạn thanh toán lại nếu cần.
              </p>
              <Link
                href="/student/store"
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm transition-colors"
              >
                Khám phá thư viện
              </Link>
            </div>
          )}

          {!error && orders.length > 0 && (
            <div className="space-y-4">
              {orders.map((order) => (
                <div
                  key={order.order_id}
                  className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden"
                >
                  <div className="px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-700/30">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-sm font-bold text-slate-800 dark:text-slate-200">
                        {order.order_code}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold ${
                          statusTone(order.status) === 'emerald'
                            ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                            : statusTone(order.status) === 'amber'
                              ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                              : statusTone(order.status) === 'red'
                                ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {statusLabel(order.status)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-sm">
                      <span className="text-slate-500 dark:text-slate-400">
                        {formatDate(order.created_at)}
                      </span>
                      <span className="font-black text-slate-900 dark:text-slate-100">
                        {formatVnd(order.total_amount)}
                      </span>
                      {order.status === 'PENDING' && (
                        <Link
                          href={getStudentCheckoutPath(order.order_code, order.total_amount)}
                          className="inline-flex items-center rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-3 py-2 shadow-sm transition-colors"
                        >
                          Tiếp tục thanh toán
                        </Link>
                      )}
                    </div>
                  </div>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-700">
                    {order.order_item?.map((item) => (
                      <li key={item.order_item_id} className="flex gap-4 p-4 sm:px-6 hover:bg-slate-50/50 dark:hover:bg-slate-700/20 transition-colors">
                        <Link
                          href={`/books/${item.book_id}`}
                          className="flex-shrink-0 w-14 h-20 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-700"
                        >
                          <BookCover
                            src={publicUploadUrl(item.book?.cover_image)}
                            alt={item.book?.title ?? ''}
                            className="w-full h-full object-cover"
                            title={item.book?.title ?? ''}
                          />
                        </Link>
                        <div className="flex-1 min-w-0">
                          <Link
                            href={`/books/${item.book_id}`}
                            className="font-bold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 line-clamp-2"
                          >
                            {item.book?.title ?? 'Sách'}
                          </Link>
                          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                            {formatVnd(item.unit_price)} × {item.quantity ?? 1}
                          </p>
                        </div>
                        <div className="flex-shrink-0 font-semibold text-slate-800 dark:text-slate-200">
                          {formatVnd(item.subtotal)}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
