'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import DashboardLayout from '@/components/DashboardLayout'
import BookCover from '@/components/BookCover'
import AlertModal from '@/components/AlertModal'
import { createPendingOrder, getAuthToken, getUserLibrary, type Book } from '@/lib/api'
import { useCart } from '@/lib/cart'

const CheckoutPayment = dynamic(
  () => import('@/components/payment/CheckoutPayment'),
  {
    ssr: false,
    loading: () => (
      <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Đang tải giao diện thanh toán…
      </div>
    ),
  }
)

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

function coverUrl(path: string | undefined | null): string {
  if (!path || path.startsWith('http')) return path || ''
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`
}

export default function CartPage() {
  const router = useRouter()
  const { items: cartItems, total: totalPrice, removeItem, clear, refresh, mounted } = useCart()
  const [isCheckingOut, setIsCheckingOut] = useState(false)
  const [alertModal, setAlertModal] = useState<{ open: boolean; message: string; variant: 'info' | 'success' | 'error' }>({
    open: false,
    message: '',
    variant: 'info',
  })
  const [ownedBookIds, setOwnedBookIds] = useState<Set<number>>(new Set())
  const [checkoutModal, setCheckoutModal] = useState<{ open: boolean; orderId: string | null; amount: number }>({
    open: false,
    orderId: null,
    amount: 0,
  })
  const [checkoutError, setCheckoutError] = useState<string | null>(null)

  useEffect(() => {
    const token = getAuthToken()
    if (!token) {
      router.push('/login')
      return
    }
    refresh()
  }, [router, refresh])

  useEffect(() => {
    const token = getAuthToken()
    if (!token) return
    getUserLibrary()
      .then((lib) => setOwnedBookIds(new Set(lib.map((item) => item.book.id))))
      .catch(() => setOwnedBookIds(new Set()))
  }, [])

  const itemsToCheckout = cartItems.filter((item) => !ownedBookIds.has(item.id))
  const ownedInCart = cartItems.filter((item) => ownedBookIds.has(item.id))
  const checkoutTotal = itemsToCheckout.reduce((sum, item) => sum + (item.price ?? 0), 0)

  const handleCheckout = async () => {
    const token = getAuthToken()
    if (!token) {
      router.push('/login')
      return
    }

    if (cartItems.length === 0) {
      setAlertModal({ open: true, message: 'Giỏ hàng đang trống', variant: 'info' })
      return
    }

    if (itemsToCheckout.length === 0) {
      setAlertModal({
        open: true,
        message: 'Tất cả sách trong giỏ bạn đã sở hữu. Vui lòng xóa khỏi giỏ hoặc thêm sách chưa mua.',
        variant: 'info',
      })
      return
    }

    try {
      setIsCheckingOut(true)
      const bookIds = itemsToCheckout.map((item) => item.id)
      const order = await createPendingOrder(bookIds)
      const orderCode = order.order_code
      const totalAmount = Number(order.total_amount)
      clear()
      setCheckoutError(null)
      setCheckoutModal({ open: true, orderId: orderCode, amount: totalAmount })
    } catch (error: unknown) {
      const raw = error instanceof Error ? error.message : 'Thanh toán thất bại. Vui lòng thử lại.'
      if (raw === 'Unauthorized') {
        router.push('/login')
        return
      }
      const message =
        raw === 'Failed to fetch' || raw === 'NetworkError when attempting to fetch resource.'
          ? 'Không kết nối được máy chủ. Vui lòng kiểm tra mạng và thử lại.'
          : raw
      setAlertModal({ open: true, message, variant: 'error' })
    } finally {
      setIsCheckingOut(false)
    }
  }

  if (!mounted) {
    return (
      <DashboardLayout>
        <div className="p-4 lg:p-10 flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4" />
            <p className="text-slate-600 dark:text-slate-400 font-semibold">Đang tải giỏ hàng...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-10">
        <div className="max-w-4xl mx-auto space-y-8 pb-16">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <Link
                href="/student/store"
                className="btn-link inline-flex items-center gap-2 mb-3"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Quay lại thư viện
              </Link>
              <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                Giỏ hàng
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                {cartItems.length === 0
                  ? 'Chưa có sách nào trong giỏ'
                  : ownedInCart.length > 0
                    ? `${cartItems.length} sách (${ownedInCart.length} đã sở hữu, ${itemsToCheckout.length} sẽ thanh toán)`
                    : `${cartItems.length} sách — Kiểm tra và thanh toán`}
              </p>
            </div>
            {cartItems.length > 0 && (
              <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <span className="font-black text-blue-700 dark:text-blue-300">{cartItems.length} sách</span>
              </div>
            )}
          </div>

          {cartItems.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-600 p-16 text-center">
              <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                <svg className="w-12 h-12 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
                Giỏ hàng trống
              </h2>
              <p className="text-slate-500 dark:text-slate-400 mb-8 max-w-sm mx-auto">
                Khám phá thư viện và thêm sách vào giỏ để mua.
              </p>
              <Link
                href="/student/store"
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3.5 rounded-2xl font-bold text-sm shadow-lg shadow-blue-500/25 transition-all active:scale-95"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                Khám phá thư viện
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Cart items */}
              <div className="lg:col-span-2 space-y-4">
                {cartItems.map((item, index) => {
                  const owned = ownedBookIds.has(item.id)
                  return (
                    <div
                      key={item.id || index}
                      className={`flex gap-4 p-5 bg-white dark:bg-slate-800 rounded-2xl border transition-colors ${
                        owned
                          ? 'border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-900/10'
                          : 'border-slate-200 dark:border-slate-700 hover:border-blue-200 dark:hover:border-blue-800'
                      }`}
                    >
                      <div className="w-20 h-28 rounded-xl overflow-hidden flex-shrink-0 bg-slate-100 dark:bg-slate-700">
                        <BookCover
                          src={coverUrl(item.thumbnail_url)}
                          alt={item.title}
                          className="w-full h-full object-cover"
                          title={item.title}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-slate-900 dark:text-slate-100 line-clamp-2">
                          {item.title}
                        </h4>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.author}
                        </p>
                        {owned && (
                          <span className="inline-block mt-2 px-2.5 py-1 bg-emerald-100 dark:bg-emerald-900/40 border border-emerald-300 dark:border-emerald-700 rounded-lg text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            Đã sở hữu
                          </span>
                        )}
                        {!owned && item.category && (
                          <span className="inline-block mt-2 px-2.5 py-1 bg-slate-100 dark:bg-slate-700 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400">
                            {item.category.name}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col items-end justify-between">
                        {owned ? (
                          <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">Đã mua</span>
                        ) : (
                          <p className="font-black text-lg text-blue-600 dark:text-blue-400">
                            {(item.price ?? 0).toLocaleString('vi-VN')}đ
                          </p>
                        )}
                        <button
                          onClick={() => removeItem(index)}
                          className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                          aria-label="Xóa khỏi giỏ"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Summary card */}
              <div className="lg:col-span-1">
                <div className="sticky top-24 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-xl shadow-slate-200/50 dark:shadow-none">
                  <h3 className="font-black text-slate-900 dark:text-slate-100 text-lg mb-4">
                    Tóm tắt đơn hàng
                  </h3>
                  <div className="space-y-3 mb-6">
                    {ownedInCart.length > 0 && (
                      <div className="flex justify-between text-sm text-amber-600 dark:text-amber-400">
                        <span>Đã sở hữu (không thanh toán)</span>
                        <span className="font-semibold">{ownedInCart.length} sách</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500 dark:text-slate-400">Số lượng thanh toán</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">{itemsToCheckout.length} sách</span>
                    </div>
                    <div className="h-px bg-slate-200 dark:bg-slate-600" />
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-600 dark:text-slate-400">Tổng cộng</span>
                      <span className="text-2xl font-black text-blue-600 dark:text-blue-400">
                        {checkoutTotal.toLocaleString('vi-VN')}đ
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={handleCheckout}
                    disabled={isCheckingOut || itemsToCheckout.length === 0}
                    className="w-full py-4 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 disabled:cursor-not-allowed text-white font-black text-sm shadow-lg shadow-blue-500/25 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    {isCheckingOut ? (
                      <>
                        <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Đang xử lý...
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        Thanh toán ngay
                      </>
                    )}
                  </button>
                  <Link
                    href="/student/store"
                    className="btn-link block text-center mt-4"
                  >
                    Tiếp tục mua sắm
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal chọn phương thức thanh toán → bấm sẽ chuyển sang trang VNPay sandbox */}
      {checkoutModal.open && checkoutModal.orderId && checkoutModal.amount > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Thanh toán đơn hàng
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCheckoutModal({ open: false, orderId: null, amount: 0 })
                  setCheckoutError(null)
                }}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors"
                aria-label="Đóng"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {checkoutError && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
                  {checkoutError}
                </div>
              )}
              <CheckoutPayment
                orderId={checkoutModal.orderId}
                amount={checkoutModal.amount}
                onError={setCheckoutError}
              />
            </div>
          </div>
        </div>
      )}

      <AlertModal
        open={alertModal.open}
        onClose={() => setAlertModal((a) => ({ ...a, open: false }))}
        message={alertModal.message}
        variant={alertModal.variant}
      />
    </DashboardLayout>
  )
}
