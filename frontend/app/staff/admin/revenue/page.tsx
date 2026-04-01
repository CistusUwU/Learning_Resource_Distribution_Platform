'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import {
  getRevenueStats,
  getPayoutBatches,
  createPayoutBatch,
  downloadPayoutCSV,
  type RevenueLecturerStat,
  type PayoutBatchItem,
} from '@/lib/api'
import { Card, CardBody, CardHeader, ErrorBanner, PageHeader, Pill, PrimaryButton, SecondaryButton } from '@/components/staff/StaffUI'

function formatVnd(n: number) {
  return new Intl.NumberFormat('vi-VN').format(n) + ' ₫'
}

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
const currentYear = new Date().getFullYear()

export default function AdminRevenuePage() {
  const [stats, setStats] = useState<RevenueLecturerStat[] | null>(null)
  const [payouts, setPayouts] = useState<PayoutBatchItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [month, setMonth] = useState<number>(new Date().getMonth() + 1)
  const [year, setYear] = useState<number>(currentYear)
  const [creating, setCreating] = useState(false)
  const [payoutNote, setPayoutNote] = useState('')

  const load = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const [s, p] = await Promise.all([
        getRevenueStats({ month, year }),
        getPayoutBatches(),
      ])
      setStats(s ?? [])
      setPayouts(p ?? [])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Lỗi tải dữ liệu')
      setStats(null)
      setPayouts(null)
    } finally {
      setLoading(false)
    }
  }, [month, year])

  useEffect(() => {
    load()
  }, [load])

  const totalRevenue = stats?.reduce((s, x) => s + x.totalEarned, 0) ?? 0
  const totalPending = stats?.reduce((s, x) => s + x.totalPending, 0) ?? 0
  const totalPaid = stats?.reduce((s, x) => s + x.totalPaid, 0) ?? 0
  const lecturerCount = stats?.length ?? 0

  const handleCreatePayout = async () => {
    if (!confirm(`Tạo đợt thanh toán tháng ${month}/${year}? Sẽ gom tất cả royalty PENDING trong tháng.`)) return
    try {
      setCreating(true)
      setError(null)
      await createPayoutBatch(month, year, payoutNote.trim() || undefined)
      setPayoutNote('')
      await load()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Tạo đợt thất bại')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="space-y-8 pb-10">
      <PageHeader
        title="Phân chia doanh thu"
        subtitle="Thống kê doanh thu theo giảng viên, tạo đợt thanh toán cuối tháng và xuất CSV."
      />

      {error && <ErrorBanner message={error} />}

      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Tháng</span>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
          >
            {MONTHS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Năm</span>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
          >
            {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </label>
        <SecondaryButton onClick={load}>Làm mới</SecondaryButton>
      </div>

      {loading ? (
        <div className="text-center py-16 text-slate-600 dark:text-slate-400 font-semibold">Đang tải...</div>
      ) : stats === null ? (
        <ErrorBanner message="Không tải được dữ liệu" />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardBody>
                <p className="text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400">Tổng doanh thu</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">{formatVnd(totalRevenue)}</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <p className="text-xs font-extrabold uppercase tracking-widest text-amber-600 dark:text-amber-400">Chờ trả</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">{formatVnd(totalPending)}</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Đã trả</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">{formatVnd(totalPaid)}</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <p className="text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400">Số GV</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">{lecturerCount} người</p>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader title="Theo giảng viên" />
            <CardBody>
              {stats.length === 0 ? (
                <p className="text-slate-600 dark:text-slate-400 font-semibold">Chưa có dữ liệu trong tháng/năm đã chọn.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 border-b border-slate-200 dark:border-slate-600">
                        <th className="py-3 pr-4">Mã GV</th>
                        <th className="py-3 pr-4">Họ tên</th>
                        <th className="py-3 pr-4">Số sách</th>
                        <th className="py-3 pr-4">Chờ trả</th>
                        <th className="py-3 pr-4">Đã trả</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {stats.map((row) => (
                        <tr key={row.lecturer.user_id}>
                          <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">{row.lecturer.lecturer_code}</td>
                          <td className="py-3 pr-4 font-semibold text-slate-800 dark:text-slate-200">{row.lecturer.full_name}</td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-400">{row.bookCount}</td>
                          <td className="py-3 pr-4 font-semibold text-amber-700 dark:text-amber-400">{formatVnd(row.totalPending)}</td>
                          <td className="py-3 pr-4 font-semibold text-emerald-700 dark:text-emerald-400">{formatVnd(row.totalPaid)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Đợt thanh toán"
              right={
                <PrimaryButton onClick={handleCreatePayout} disabled={creating}>
                  {creating ? 'Đang tạo...' : 'Tạo đợt thanh toán'}
                </PrimaryButton>
              }
            />
            <CardBody>
              <div className="mb-4">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ghi chú cho giảng viên (tùy chọn)
                </label>
                <textarea
                  value={payoutNote}
                  onChange={(e) => setPayoutNote(e.target.value)}
                  placeholder="Ví dụ: Đợt thanh toán tháng 3 sẽ chuyển khoản trước ngày 15."
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400"
                />
              </div>
              {payouts?.length === 0 ? (
                <p className="text-slate-600 dark:text-slate-400 font-semibold">Chưa có đợt thanh toán nào.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 border-b border-slate-200 dark:border-slate-600">
                        <th className="py-3 pr-4">Tháng/Năm</th>
                        <th className="py-3 pr-4">Tổng tiền</th>
                        <th className="py-3 pr-4">Số GV</th>
                        <th className="py-3 pr-4">Trạng thái</th>
                        <th className="py-3 pr-4">Hành động</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {payouts?.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 pr-4 font-semibold">{p.month}/{p.year}</td>
                          <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">{formatVnd(p.total_amount)}</td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-400">{p._count?.royalty_record ?? '—'} bản ghi</td>
                          <td className="py-3 pr-4">
                            <Pill tone={p.status === 'COMPLETED' ? 'emerald' : 'amber'}>{p.status}</Pill>
                          </td>
                          <td className="py-3 pr-4 flex gap-2">
                            <Link
                              href={`/staff/admin/revenue/payouts/${p.id}`}
                              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-200 dark:hover:bg-slate-600"
                            >
                              Xem chi tiết
                            </Link>
                            <button
                              type="button"
                              onClick={() => downloadPayoutCSV(p.id).catch((e) => setError(e instanceof Error ? e.message : 'Xuất CSV thất bại'))}
                              className="px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold hover:bg-emerald-200 dark:hover:bg-emerald-800/60"
                            >
                              Xuất CSV
                            </button>
                          </td>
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
