'use client';

import { useState } from 'react';
import { getAuthToken } from '@/lib/api';

const VNPAY_BANKS = [
  { code: 'NCB', name: 'Ngân hàng NCB' },
  { code: 'VNBANK', name: 'Vietcombank' },
  { code: 'TCB', name: 'Techcombank' },
  { code: 'VIETINBANK', name: 'VietinBank' },
  { code: 'BIDV', name: 'BIDV' },
  { code: 'AGRIBANK', name: 'Agribank' },
] as const;

type PaymentMethod = 'VNPAY_QR' | 'VNPAY_ATM';

export interface CheckoutPaymentProps {
  orderId: string;
  amount: number;
  onError?: (message: string) => void;
  /** When set, open VNPay in parent (e.g. iframe) instead of redirecting top window */
  onOpenInFrame?: (url: string) => void;
}

/**
 * Checkout payment UI: choose QR or ATM, optional bank, then redirect to VNPay.
 */
export default function CheckoutPayment({
  orderId,
  amount,
  onError,
  onOpenInFrame,
}: CheckoutPaymentProps) {
  const [method, setMethod] = useState<PaymentMethod>('VNPAY_QR');
  const [bankCode, setBankCode] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const formatVnd = (v: number) =>
    new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(v);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) {
      onError?.('Bạn cần đăng nhập để thanh toán.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/payment/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderId,
          method,
          ...(method === 'VNPAY_ATM' && bankCode ? { bankCode } : {}),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(data.message) ? data.message[0] : data.message;
        onError?.(msg || 'Tạo link thanh toán thất bại.');
        return;
      }

      const url = data.paymentUrl;
      if (url && typeof url === 'string') {
        if (onOpenInFrame) {
          onOpenInFrame(url);
        } else {
          window.location.href = url;
        }
      } else {
        onError?.('Không nhận được link thanh toán.');
      }
    } catch {
      onError?.('Lỗi kết nối. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-md">
      <div>
        <p className="text-lg font-medium text-slate-700 dark:text-slate-300">
          Số tiền thanh toán: <span className="text-emerald-600 dark:text-emerald-400">{formatVnd(amount)}</span>
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
          Phương thức thanh toán
        </label>
        <div className="space-y-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="method"
              value="VNPAY_QR"
              checked={method === 'VNPAY_QR'}
              onChange={() => setMethod('VNPAY_QR')}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-slate-700 dark:text-slate-300">Mã QR VNPay</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="method"
              value="VNPAY_ATM"
              checked={method === 'VNPAY_ATM'}
              onChange={() => setMethod('VNPAY_ATM')}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-slate-700 dark:text-slate-300">Ứng dụng ngân hàng (thẻ ATM)</span>
          </label>
        </div>
      </div>

      {method === 'VNPAY_ATM' && (
        <div>
          <label htmlFor="bank" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Chọn ngân hàng
          </label>
          <select
            id="bank"
            value={bankCode}
            onChange={(e) => setBankCode(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          >
            <option value="">-- Chọn ngân hàng (có thể chọn sau trên VNPay) --</option>
            {VNPAY_BANKS.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-2.5 px-4 flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            Đang chuyển hướng...
          </>
        ) : (
          'Thanh toán qua VNPay'
        )}
      </button>
    </form>
  );
}
