'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { getAdminTransactionById, type AdminTransactionItem } from '@/lib/api'
import { Card, CardBody, CardHeader, ErrorBanner, PageHeader } from '@/components/staff/StaffUI'

function formatVnd(n: number) {
  return new Intl.NumberFormat('vi-VN').format(n) + ' ₫'
}

function formatPayDate(s: string | null) {
  if (!s || s.length < 14) return '—'
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)} ${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12, 14)}`
}

export default function AdminTransactionDetailPage() {
  const params = useParams()
  const id = params?.id as string
  const [txn, setTxn] = useState<AdminTransactionItem | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    const run = async () => {
      try {
        setLoading(true)
        setError(null)
        const data = await getAdminTransactionById(id)
        setTxn(data)
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Không tìm thấy giao dịch')
        setTxn(null)
      } finally {
        setLoading(false)
      }
    }
    run()
  }, [id])

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center gap-4">
        <Link
          href="/staff/admin/transactions"
          className="text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 font-medium text-sm"
        >
          ← Sao kê giao dịch
        </Link>
      </div>
      <PageHeader title="Chi tiết giao dịch" subtitle={id} />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <p className="text-slate-500 dark:text-slate-400 py-8">Đang tải...</p>
      ) : !txn ? (
        <p className="text-slate-500 dark:text-slate-400 py-8">Không có dữ liệu</p>
      ) : (
        <>
          <Card>
            <CardHeader title="Thông tin giao dịch" />
            <CardBody className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Mã giao dịch:</span>
                  <span className="ml-2 font-mono font-medium text-slate-900 dark:text-slate-100">{txn.transactionCode}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Mã VNPay:</span>
                  <span className="ml-2 font-mono text-slate-700 dark:text-slate-300">{txn.gatewayTransactionId ?? '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Số tiền:</span>
                  <span className="ml-2 font-semibold text-slate-900 dark:text-slate-100">{formatVnd(txn.amount)}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Trạng thái:</span>
                  <span className={`ml-2 font-medium ${
                    txn.status === 'SUCCESS' ? 'text-green-600 dark:text-green-400' :
                    txn.status === 'FAILED' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
                  }`}>
                    {txn.status === 'SUCCESS' ? 'Thành công' : txn.status === 'FAILED' ? 'Thất bại' : 'Đang xử lý'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Ngân hàng:</span>
                  <span className="ml-2 text-slate-700 dark:text-slate-300">{txn.bankCode ?? '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Loại thẻ:</span>
                  <span className="ml-2 text-slate-700 dark:text-slate-300">{txn.cardType ?? '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Ngày thanh toán:</span>
                  <span className="ml-2 text-slate-700 dark:text-slate-300">{formatPayDate(txn.payDate)}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Mã phản hồi:</span>
                  <span className="ml-2 text-slate-700 dark:text-slate-300">{txn.responseCode ?? '—'}</span>
                </div>
              </div>
              {txn.note && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 text-sm">Ghi chú:</span>
                  <p className="mt-1 text-slate-700 dark:text-slate-300 text-sm">{txn.note}</p>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Thông tin đơn hàng liên quan" />
            <CardBody className="space-y-2 text-sm">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Mã đơn hàng:</span>
                <span className="ml-2 font-mono text-slate-900 dark:text-slate-100">{txn.order?.order_code ?? txn.orderId}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Trạng thái đơn:</span>
                <span className="ml-2 text-slate-700 dark:text-slate-300">{txn.order?.status ?? '—'}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Ngày tạo đơn:</span>
                <span className="ml-2 text-slate-700 dark:text-slate-300">
                  {txn.order?.created_at ? new Date(txn.order.created_at).toLocaleString('vi-VN') : '—'}
                </span>
              </div>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  )
}
