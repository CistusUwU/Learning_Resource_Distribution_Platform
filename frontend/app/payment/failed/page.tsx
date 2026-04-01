import { Suspense } from 'react'
import { PaymentFailedClient } from './failed.client'

/**
 * Payment failed page. Shows message by VNPay response code and retry button.
 */
export default function PaymentFailedPage() {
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
      <PaymentFailedClient />
    </Suspense>
  )
}
