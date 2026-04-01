'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  getPayoutDetail,
  confirmPayout,
  downloadPayoutCSV,
  type PayoutDetail,
} from '@/lib/api'
import { Card, CardBody, ErrorBanner, PageHeader, Pill, PrimaryButton } from '@/components/staff/StaffUI'

function formatVnd(n: number) {
  return new Intl.NumberFormat('vi-VN').format(n) + ' ₫'
}

export default function PayoutDetailPage() {
  const params = useParams()
  const id = params?.id as string
  const [detail, setDetail] = useState<PayoutDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [confirming, setConfirming] = useState(false)
  const [confirmNote, setConfirmNote] = useState('')

  useEffect(() => {
    if (!id) return
    getPayoutDetail(id)
      .then(setDetail)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Lỗi tải'))
      .finally(() => setLoading(false))
  }, [id])

  const handleExport = () => {
    downloadPayoutCSV(id).catch((e) => setError(e instanceof Error ? e.message : 'Xuất CSV thất bại'))
  }

  const handleConfirm = async () => {
    if (!detail) return
    const count = detail.breakdown?.length ?? 0
    const total = formatVnd(detail.total_amount)
    if (!confirm(`Xác nhận đã chuyển khoản cho ${count} giảng viên, tổng ${total}?`)) return
    try {
      setConfirming(true)
      setError(null)
      await confirmPayout(id, confirmNote.trim() ? { note: confirmNote.trim() } : undefined)
      setConfirmNote('')
      const updated = await getPayoutDetail(id)
      setDetail(updated)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Xác nhận thất bại')
    } finally {
      setConfirming(false)
    }
  }

  const canConfirm = detail && (detail.status === 'PENDING' || detail.status === 'PROCESSING')

  if (loading) {
    return (
      <div className="space-y-8 pb-10">
        <PageHeader title="Chi tiết đợt thanh toán" />
        <div className="text-center py-16 text-slate-600 dark:text-slate-400 font-semibold">Đang tải...</div>
      </div>
    )
  }

  if (error && !detail) {
    return (
      <div className="space-y-8 pb-10">
        <PageHeader title="Chi tiết đợt thanh toán" />
        <ErrorBanner message={error} />
        <Link href="/staff/admin/revenue" className="btn-link">← Quay lại</Link>
      </div>
    )
  }

  return (
    <div className="space-y-8 pb-10">
      <PageHeader
        title={`Đợt thanh toán ${detail?.month}/${detail?.year}`}
        subtitle={detail ? `Tổng ${formatVnd(detail.total_amount)} · ${detail.breakdown?.length ?? 0} giảng viên` : undefined}
      />

      {error && <ErrorBanner message={error} />}

      {detail && (
        <>
          {canConfirm && (
            <div className="mb-4">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ghi chú cho giảng viên (tùy chọn)
              </label>
              <textarea
                value={confirmNote}
                onChange={(e) => setConfirmNote(e.target.value)}
                placeholder="Ví dụ: Đã chuyển khoản ngày 15. Mọi thắc mắc liên hệ phòng Kế toán."
                rows={2}
                className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400"
              />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <Pill tone={detail.status === 'COMPLETED' ? 'emerald' : 'amber'}>{detail.status}</Pill>
            <PrimaryButton onClick={handleExport}>Xuất CSV</PrimaryButton>
            {canConfirm && (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={confirming}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-extrabold"
              >
                {confirming ? 'Đang xác nhận...' : 'Xác nhận đã trả'}
              </button>
            )}
            <Link
              href="/staff/admin/revenue"
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 text-sm font-extrabold hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Quay lại
            </Link>
          </div>

          {detail.note && (
            <Card>
              <CardBody>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Ghi chú cho giảng viên</h2>
                <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{detail.note}</p>
              </CardBody>
            </Card>
          )}
          <Card>
            <CardBody>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 mb-4">Breakdown theo giảng viên</h2>
              {!detail.breakdown?.length ? (
                <p className="text-slate-600 dark:text-slate-400 font-semibold">Không có bản ghi.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 border-b border-slate-200 dark:border-slate-600">
                        <th className="py-3 pr-4">Mã GV</th>
                        <th className="py-3 pr-4">Họ tên</th>
                        <th className="py-3 pr-4">Sách</th>
                        <th className="py-3 pr-4">Số tiền cần trả</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {detail.breakdown.map((b) => (
                        <tr key={b.lecturer.user_id}>
                          <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">{b.lecturer.lecturer_code}</td>
                          <td className="py-3 pr-4 font-semibold text-slate-800 dark:text-slate-200">{b.lecturer.full_name}</td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-400 max-w-xs truncate" title={b.bookTitles.join(', ')}>
                            {b.bookTitles.join(' | ')}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">{formatVnd(b.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>
        </>
      )}
    </div>
  )
}
