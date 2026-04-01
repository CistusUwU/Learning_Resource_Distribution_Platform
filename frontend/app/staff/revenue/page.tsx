'use client'

import { useEffect, useMemo, useState } from 'react'
import { getLecturerOwnRevenue, type LecturerRevenueResponse } from '@/lib/api'
import { Card, CardBody, ErrorBanner, PageHeader, Pill } from '@/components/staff/StaffUI'

function formatVnd(n: number) {
  return new Intl.NumberFormat('vi-VN').format(n) + ' ₫'
}

function formatDate(s: string) {
  try {
    return new Date(s).toLocaleDateString('vi-VN')
  } catch {
    return s
  }
}

export default function LecturerRevenuePage() {
  const [data, setData] = useState<LecturerRevenueResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getLecturerOwnRevenue()
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Lỗi tải dữ liệu'))
      .finally(() => setLoading(false))
  }, [])

  const payoutBatches = useMemo(() => {
    if (!data?.records?.length) return []
    const seen = new Set<string>()
    const list: Array<{ id: string; month: number; year: number; status: string; note: string | null }> = []
    for (const r of data.records) {
      const batch = r.payout_batch
      if (batch && !seen.has(batch.id)) {
        seen.add(batch.id)
        list.push({ id: batch.id, month: batch.month, year: batch.year, status: batch.status, note: batch.note ?? null })
      }
    }
    return list.sort((a, b) => b.year - a.year || b.month - a.month)
  }, [data?.records])

  if (loading) {
    return (
      <div className="space-y-8 pb-10">
        <PageHeader title="Doanh thu của tôi" subtitle="Tổng quan và lịch sử nhuận bút." />
        <div className="text-center py-16 text-slate-600 dark:text-slate-400 font-semibold">Đang tải...</div>
      </div>
    )
  }

  return (
    <div className="space-y-8 pb-10">
      <PageHeader title="Doanh thu của tôi" subtitle="Tổng quan và lịch sử nhuận bút từ sách đã bán." />

      {error && <ErrorBanner message={error} />}

      {data && (
        <>
          {payoutBatches.length > 0 && (
            <Card>
              <CardBody>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 mb-3">Thông báo đợt thanh toán</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">Các đợt thanh toán bạn tham gia và ghi chú từ Admin.</p>
                <div className="space-y-3">
                  {payoutBatches.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/50 p-4"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-slate-100">Tháng {b.month}/{b.year}</span>
                        <Pill tone={b.status === 'COMPLETED' ? 'emerald' : 'amber'}>{b.status}</Pill>
                      </div>
                      {b.note && (
                        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{b.note}</p>
                      )}
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardBody>
                <p className="text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400">Tổng doanh thu</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">{formatVnd(data.totalEarned)}</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <p className="text-xs font-extrabold uppercase tracking-widest text-amber-600 dark:text-amber-400">Chờ thanh toán</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">{formatVnd(data.totalPending)}</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Đã nhận</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">{formatVnd(data.totalPaid)}</p>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardBody>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 mb-4">Lịch sử</h2>
              {!data.records?.length ? (
                <p className="text-slate-600 dark:text-slate-400 font-semibold">Chưa có bản ghi doanh thu.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 border-b border-slate-200 dark:border-slate-600">
                        <th className="py-3 pr-4">Sách</th>
                        <th className="py-3 pr-4">Người mua</th>
                        <th className="py-3 pr-4">% Chia</th>
                        <th className="py-3 pr-4">Số tiền</th>
                        <th className="py-3 pr-4">Trạng thái</th>
                        <th className="py-3 pr-4">Ngày</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {data.records.map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">{r.book?.title ?? '—'}</td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-400">
                            {r.student ? `${r.student.full_name} (${r.student.student_code})` : '—'}
                          </td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-400">{r.share_percent}%</td>
                          <td className="py-3 pr-4 font-semibold text-slate-800 dark:text-slate-200">{formatVnd(r.earned_amount)}</td>
                          <td className="py-3 pr-4">
                            <Pill tone={r.status === 'PAID' ? 'emerald' : 'amber'}>{r.status}</Pill>
                          </td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-400">{formatDate(r.created_at)}</td>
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
