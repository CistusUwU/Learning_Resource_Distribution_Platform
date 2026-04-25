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
        <div className="p-4 lg:p-10 max-w-md mx-auto text-center space-y-4">
          <p className="text-slate-600 dark:text-slate-400">
            Thiếu mã đơn hoặc số tiền. Sau khi đặt hàng, nếu bạn quay về trang chủ mà chưa thanh toán xong, mở{' '}
            <strong>Đơn hàng &amp; thanh toán</strong> (menu bên trái) rồi bấm &quot;Tiếp tục thanh toán&quot;.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/student/purchase-history"
              className="inline-block rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-medium py-2.5 px-6"
            >
              Đơn hàng của tôi
            </Link>
            <Link
              href="/cart"
              className="inline-block rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 font-medium py-2.5 px-6 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Giỏ hàng
            </Link>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-10 max-w-2xl mx-auto">
        <div className="flex flex-wrap gap-4 mb-6 text-sm">
          <Link href="/student/purchase-history" className="btn-link inline-flex items-center gap-2">
            ← Đơn hàng &amp; thanh toán
          </Link>
          <Link href="/cart" className="text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 font-semibold">
            Giỏ hàng
          </Link>
        </div>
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
