'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import CheckoutPayment from '@/components/payment/CheckoutPayment';
import { getAuthToken } from '@/lib/api';

function CheckoutContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId');
  const amountParam = searchParams.get('amount');
  const amount = amountParam ? Number(amountParam) : 0;
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <DashboardLayout>
        <div className="p-4 lg:p-10 flex items-center justify-center min-h-[400px]">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
        </div>
      </DashboardLayout>
    );
  }

  const token = getAuthToken();
  if (!token) {
    return (
      <DashboardLayout>
        <div className="p-4 lg:p-10 max-w-md mx-auto text-center">
          <p className="text-slate-600 dark:text-slate-400 mb-4">
            Bạn cần đăng nhập để thanh toán.
          </p>
          <Link
            href="/login"
            className="inline-block rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 px-6"
          >
            Đăng nhập
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  if (!orderId || !amount || amount <= 0) {
    return (
      <DashboardLayout>
        <div className="p-4 lg:p-10 max-w-md mx-auto text-center">
          <p className="text-slate-600 dark:text-slate-400 mb-4">
            Thiếu thông tin đơn hàng. Vui lòng thanh toán từ giỏ hàng.
          </p>
          <Link
            href="/cart"
            className="inline-block rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 px-6"
          >
            Về giỏ hàng
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-10 max-w-2xl mx-auto">
        <Link
          href="/cart"
          className="btn-link inline-flex items-center gap-2 mb-6"
        >
          ← Quay lại giỏ hàng
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-6">
          Thanh toán qua VNPay
        </h1>
        {error && (
          <div className="mb-4 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}
        <CheckoutPayment
          orderId={orderId}
          amount={amount}
          onError={setError}
        />
      </div>
    </DashboardLayout>
  );
}

export default function PaymentCheckoutPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout>
          <div className="p-4 flex justify-center min-h-[300px]">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent" />
          </div>
        </DashboardLayout>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
