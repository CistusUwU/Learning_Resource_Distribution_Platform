'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import BookCover from './BookCover'
import { useCart } from '@/lib/cart'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

function coverUrl(path: string | undefined | null): string {
  if (!path || path.startsWith('http')) return path || ''
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`
}

interface CartDrawerProps {
  open: boolean
  onClose: () => void
  onCheckout?: () => void
  /** When true, checkout button navigates to /cart instead of calling onCheckout */
  showCheckoutLink?: boolean
}

export default function CartDrawer({
  open,
  onClose,
  onCheckout,
  showCheckoutLink = true,
}: CartDrawerProps) {
  const { items, total, removeItem, refresh, mounted } = useCart()

  useEffect(() => {
    if (open) refresh()
  }, [open, refresh])

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    if (open) {
      document.addEventListener('keydown', handleEscape)
      document.body.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 dark:bg-black/60 z-40 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="fixed inset-y-0 right-0 w-full max-w-md bg-white dark:bg-slate-800 shadow-2xl z-50 flex flex-col cart-drawer-slide"
        role="dialog"
        aria-modal="true"
        aria-label="Giỏ hàng"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <div>
              <h2 className="font-black text-lg text-slate-900 dark:text-slate-100">Giỏ hàng</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{items.length} sách</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors"
            aria-label="Đóng"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
              <p className="font-semibold text-slate-600 dark:text-slate-400">Giỏ hàng trống</p>
              <p className="text-sm text-slate-500 dark:text-slate-500 mt-1">Thêm sách từ thư viện</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-700">
              {items.map((item, index) => (
                <div
                  key={item.id || index}
                  className="flex gap-4 p-4 hover:bg-slate-50/50 dark:hover:bg-slate-700/30 transition-colors"
                >
                  <div className="w-14 h-18 rounded-lg overflow-hidden flex-shrink-0 bg-slate-100 dark:bg-slate-700">
                    <BookCover
                      src={coverUrl(item.thumbnail_url)}
                      alt={item.title}
                      className="w-full h-full object-cover"
                      title={item.title}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm line-clamp-2">
                      {item.title}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.category?.name || item.author}
                    </p>
                    <p className="font-black text-blue-600 dark:text-blue-400 text-sm mt-2">
                      {(item.price ?? 0).toLocaleString('vi-VN')}đ
                    </p>
                  </div>
                  <button
                    onClick={() => removeItem(index)}
                    className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors self-start"
                    aria-label="Xóa"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 dark:border-slate-700 p-4 space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">Tổng cộng</span>
              <span className="text-xl font-black text-slate-900 dark:text-slate-100">
                {total.toLocaleString('vi-VN')}đ
              </span>
            </div>
            {showCheckoutLink ? (
              <Link
                href="/cart"
                onClick={onClose}
                className="block w-full py-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-center transition-colors shadow-lg shadow-blue-500/25"
              >
                Thanh toán ngay
              </Link>
            ) : (
              <button
                onClick={() => {
                  onCheckout?.()
                  onClose()
                }}
                className="w-full py-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black transition-colors shadow-lg shadow-blue-500/25"
              >
                Thanh toán ngay
              </button>
            )}
          </div>
        )}
      </div>
    </>
  )
}
