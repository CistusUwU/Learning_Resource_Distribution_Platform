'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  getCurrentUser,
  getStudentOrders,
  getStaffBooks,
  getStudentCheckoutPath,
  type User,
  type StudentOrder,
  type StaffBook,
} from '@/lib/api'

export interface NotificationItem {
  id: string
  title: string
  message: string
  link: string
  time: string
}

function formatOrderStatus(status: string | null): string {
  if (status === 'COMPLETED') return 'Đã thanh toán'
  if (status === 'PENDING') return 'Đang chờ thanh toán'
  if (status === 'CANCELLED') return 'Đã hủy'
  if (status === 'REFUNDED') return 'Đã hoàn tiền'
  return status || '—'
}

function formatBookStatus(status: string): string {
  if (status === 'PENDING') return 'Đang chờ duyệt'
  if (status === 'APPROVED') return 'Đã duyệt'
  if (status === 'REJECTED') return 'Bị từ chối'
  if (status === 'UPDATE_REQUIRED') return 'Yêu cầu chỉnh sửa'
  return status
}

function formatTime(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)
  if (diffMins < 1) return 'Vừa xong'
  if (diffMins < 60) return `${diffMins} phút trước`
  if (diffHours < 24) return `${diffHours} giờ trước`
  if (diffDays < 7) return `${diffDays} ngày trước`
  return d.toLocaleDateString('vi-VN')
}

async function fetchNotifications(user: User): Promise<NotificationItem[]> {
  const items: NotificationItem[] = []
  if (user.role === 'STUDENT') {
    const orders = await getStudentOrders()
    const sorted = [...orders].sort((a, b) => {
      const t1 = a.created_at ? new Date(a.created_at).getTime() : 0
      const t2 = b.created_at ? new Date(b.created_at).getTime() : 0
      return t2 - t1
    })
    sorted.slice(0, 15).forEach((o: StudentOrder) => {
      const isPending = o.status === 'PENDING'
      items.push({
        id: `order-${o.order_id}`,
        title: `Đơn hàng #${o.order_code}`,
        message: formatOrderStatus(o.status),
        link: isPending ? getStudentCheckoutPath(o.order_code, o.total_amount) : '/student/purchase-history',
        time: formatTime(o.created_at),
      })
    })
    return items
  }
  if (user.role === 'STAFF' || user.isAdmin) {
    const books = await getStaffBooks()
    const withStatus = books.filter((b) => b.approval_status && b.approval_status !== 'DRAFT')
    const sorted = [...withStatus].sort((a, b) => {
      const t1 = new Date(a.last_updated || 0).getTime()
      const t2 = new Date(b.last_updated || 0).getTime()
      return t2 - t1
    })
    sorted.slice(0, 15).forEach((b: StaffBook) => {
      items.push({
        id: `book-${b.id}`,
        title: b.title.length > 40 ? b.title.slice(0, 40) + '…' : b.title,
        message: formatBookStatus(b.approval_status || ''),
        link: '/staff/books',
        time: formatTime(b.last_updated),
      })
    })
    return items
  }
  return items
}

export default function HeaderNotifications() {
  const [user, setUser] = useState<User | null>(null)
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    getCurrentUser()
      .then(setUser)
      .catch(() => setUser(null))
  }, [])

  useEffect(() => {
    if (!user) return
    if (open) setLoading(true)
    setError(null)
    fetchNotifications(user)
      .then(setItems)
      .catch((e) => {
        setError(e instanceof Error ? e.message : 'Không tải được thông báo')
        setItems([])
      })
      .finally(() => setLoading(false))
  }, [user, open])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (!user) return null

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full text-slate-600 dark:text-slate-400 transition-colors"
        title="Thông báo"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {items.length > 0 && (
          <span className="absolute top-1 right-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white px-1">
            {items.length > 99 ? '99+' : items.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 max-h-[min(24rem,70vh)] overflow-hidden rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 shadow-xl z-50 flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-700 shrink-0">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">Thông báo</h3>
          </div>
          <div className="overflow-y-auto flex-1 min-h-0">
            {loading && (
              <div className="p-6 text-center text-slate-500 dark:text-slate-400 text-sm">
                Đang tải…
              </div>
            )}
            {!loading && error && (
              <div className="p-4 text-center text-red-600 dark:text-red-400 text-sm">
                {error}
              </div>
            )}
            {!loading && !error && items.length === 0 && (
              <div className="p-6 text-center text-slate-500 dark:text-slate-400 text-sm">
                Chưa có thông báo
              </div>
            )}
            {!loading && !error && items.length > 0 && (
              <ul className="divide-y divide-slate-100 dark:divide-slate-700">
                {items.map((n) => (
                  <li key={n.id}>
                    <Link
                      href={n.link}
                      onClick={() => setOpen(false)}
                      className="block px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors text-left"
                    >
                      <p className="font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                        {n.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{n.message}</p>
                      {n.time && (
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{n.time}</p>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {(user.role === 'STUDENT' && items.length > 0) && (
            <div className="border-t border-slate-200 dark:border-slate-700 p-2 shrink-0">
              <Link
                href="/student/purchase-history"
                onClick={() => setOpen(false)}
                className="block text-center py-2 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Xem tất cả đơn hàng
              </Link>
            </div>
          )}
          {((user.role === 'STAFF' || user.isAdmin) && items.length > 0) && (
            <div className="border-t border-slate-200 dark:border-slate-700 p-2 shrink-0">
              <Link
                href="/staff/books"
                onClick={() => setOpen(false)}
                className="block text-center py-2 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Xem sách của tôi
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
