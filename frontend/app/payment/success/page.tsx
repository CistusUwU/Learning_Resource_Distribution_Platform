import { Suspense } from 'react'
import { PaymentSuccessClient } from './success.client'

/**
 * Payment success page. Shows txnRef from query and link to order.
 * If loaded inside iframe (e.g. after VNPay return), redirect top window to this page.
 */
export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 px-4">
          <div className="max-w-md w-full text-center text-slate-600 dark:text-slate-400 font-semibold">
            Đang tải…
          </div>
        </div>
      }
    >
      <PaymentSuccessClient />
    </Suspense>
  )
}
