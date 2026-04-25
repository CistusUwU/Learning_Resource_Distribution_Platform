'use client'

import { useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'

const RESPONSE_MESSAGES: Record<string, string> = {
  '07': 'Giao dịch bị nghi ngờ gian lận',
  '09': 'Thẻ chưa đăng ký Internet Banking',
  '10': 'Xác thực thẻ sai quá 3 lần',
  '11': 'Giao dịch hết hạn',
  '12': 'Thẻ bị khóa',
  '24': 'Khách hàng hủy giao dịch',
  '51': 'Số dư không đủ',
  '65': 'Vượt hạn mức giao dịch',
  '75': 'Ngân hàng đang bảo trì',
}

export function PaymentFailedClient() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const code = searchParams.get('code') ?? ''
  const message = (code && RESPONSE_MESSAGES[code]) || 'Thanh toán thất bại, vui lòng thử lại.'

  useEffect(() => {
    if (typeof window !== 'undefined' && window.self !== window.top) {
      window.top!.location.href = window.location.href
    }
  }, [])

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 px-4">
      <div className="max-w-md w-full text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 mb-6">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
        <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-200 mb-2">Thanh toán thất bại</h1>
        <p className="text-slate-600 dark:text-slate-400 mb-6">{message}</p>
        {code && <p className="text-sm text-slate-500 dark:text-slate-500 mb-4">Mã lỗi: {code}</p>}
        <div className="flex flex-col sm:flex-row gap-3 justify-center items-stretch sm:items-center">
          <Link
            href="/student/purchase-history"
            className="inline-block rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-medium py-2.5 px-6 text-center"
          >
            Đơn hàng — tiếp tục thanh toán
          </Link>
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-block rounded-lg bg-slate-600 hover:bg-slate-700 text-white font-medium py-2.5 px-6"
          >
            Quay lại
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-4">
          Đơn vẫn ở trạng thái chờ thanh toán; bạn không cần thêm lại sách vào giỏ.
        </p>
      </div>
    </div>
  )
}

