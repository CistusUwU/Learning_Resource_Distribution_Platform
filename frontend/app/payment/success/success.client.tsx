'use client'

import { useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'

export function PaymentSuccessClient() {
  const searchParams = useSearchParams()
  const txnRef = searchParams.get('txnRef') ?? ''

  useEffect(() => {
    if (typeof window !== 'undefined' && window.self !== window.top) {
      window.top!.location.href = window.location.href
    }
  }, [])

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 px-4">
      <div className="max-w-md w-full text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 mb-6">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-200 mb-2">Thanh toán thành công!</h1>
        <p className="text-slate-600 dark:text-slate-400 mb-4">Đơn hàng của bạn đang được xử lý.</p>
        {txnRef && (
          <p className="text-sm text-slate-500 dark:text-slate-500 mb-6 font-mono">
            Mã giao dịch: {txnRef}
          </p>
        )}
        <Link
          href="/student"
          className="inline-block rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-2.5 px-6"
        >
          Về trang chủ
        </Link>
      </div>
    </div>
  )
}

