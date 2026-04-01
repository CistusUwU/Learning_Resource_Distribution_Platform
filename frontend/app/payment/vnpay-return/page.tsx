'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

const BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
const API_BASE = `${BASE}/api`;

/**
 * VNPay return URL page. When VNPAY_RETURN_URL points to frontend (e.g. localhost:3000),
 * user lands here after payment. We call backend to verify and then redirect to success/failed.
 */
function VnpayReturnContent() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'redirect' | 'error'>('loading');

  useEffect(() => {
    const queryString = searchParams.toString();
    if (!queryString) {
      setStatus('error');
      return;
    }

    const run = async () => {
      try {
        const res = await fetch(
          `${API_BASE}/payment/vnpay-return?${queryString}`,
          { headers: { Accept: 'application/json' } }
        );
        const data = (await res.json()) as {
          success?: boolean;
          txnRef?: string;
          responseCode?: string;
        };

        if (data.success) {
          window.location.replace(
            `/payment/success?txnRef=${encodeURIComponent(data.txnRef ?? '')}`
          );
        } else {
          window.location.replace(
            `/payment/failed?code=${encodeURIComponent(data.responseCode ?? '')}&txnRef=${encodeURIComponent(data.txnRef ?? '')}`
          );
        }
        setStatus('redirect');
      } catch {
        setStatus('error');
      }
    };

    run();
  }, [searchParams]);

  if (status === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <p className="text-slate-600 dark:text-slate-400">
          Không xác thực được kết quả thanh toán.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
      <div className="text-center">
        <div className="inline-block animate-spin rounded-full h-10 w-10 border-2 border-emerald-600 border-t-transparent mb-4" />
        <p className="text-slate-600 dark:text-slate-400">
          Đang xác thực thanh toán...
        </p>
      </div>
    </div>
  );
}

export default function VnpayReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
          <div className="inline-block animate-spin rounded-full h-10 w-10 border-2 border-emerald-600 border-t-transparent" />
        </div>
      }
    >
      <VnpayReturnContent />
    </Suspense>
  );
}
