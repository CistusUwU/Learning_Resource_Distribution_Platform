'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import {
  getAdminTransactions,
  getAdminTransactionStatistics,
  downloadAdminTransactionsCSV,
  type AdminTransactionItem,
  type AdminTransactionStatistics,
} from '@/lib/api'
import { Card, CardBody, CardHeader, ErrorBanner, PageHeader } from '@/components/staff/StaffUI'

const BANKS = [
  { value: '', label: 'Tất cả NH' },
  { value: 'NCB', label: 'NCB' },
  { value: 'VNBANK', label: 'Vietcombank' },
  { value: 'TCB', label: 'Techcombank' },
  { value: 'BIDV', label: 'BIDV' },
  { value: 'AGRIBANK', label: 'Agribank' },
]

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả' },
  { value: 'SUCCESS', label: 'Thành công' },
  { value: 'FAILED', label: 'Thất bại' },
  { value: 'PENDING', label: 'Đang xử lý' },
]

function formatVnd(n: number) {
  return new Intl.NumberFormat('vi-VN').format(n) + ' ₫'
}

function StatusBadge({ status }: { status: string }) {
  const t = status === 'SUCCESS' ? 'success' : status === 'FAILED' ? 'error' : 'warning'
  const label = status === 'SUCCESS' ? 'Thành công' : status === 'FAILED' ? 'Thất bại' : 'Đang xử lý'
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        t === 'success'
          ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
          : t === 'error'
            ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
            : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400'
      }`}
    >
      {label}
    </span>
  )
}

export default function AdminTransactionsPage() {
  const [stats, setStats] = useState<AdminTransactionStatistics | null>(null)
  const [list, setList] = useState<{ data: AdminTransactionItem[]; total: number; page: number; limit: number; totalPages: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)

  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [status, setStatus] = useState('')
  const [bankCode, setBankCode] = useState('')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const limit = 20

  const load = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const [s, l] = await Promise.all([
        getAdminTransactionStatistics(fromDate || undefined, toDate || undefined),
        getAdminTransactions({
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          status: status || undefined,
          bankCode: bankCode || undefined,
          keyword: keyword.trim() || undefined,
          page,
          limit,
        }),
      ])
      setStats(s)
      setList(l)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Lỗi tải dữ liệu')
      setStats(null)
      setList(null)
    } finally {
      setLoading(false)
    }
  }, [fromDate, toDate, status, bankCode, keyword, page])

  useEffect(() => {
    load()
  }, [load])

  const handleExport = async () => {
    try {
      setExporting(true)
      await downloadAdminTransactionsCSV({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        status: status || undefined,
        bankCode: bankCode || undefined,
        keyword: keyword.trim() || undefined,
      })
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Xuất CSV thất bại')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Sao kê giao dịch"
        subtitle="Xem danh sách và thống kê giao dịch thanh toán VNPay, xuất báo cáo CSV."
      />

      {error && <ErrorBanner message={error} />}

      {/* Filter bar */}
      <Card>
        <CardHeader title="Bộ lọc" />
        <CardBody>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Từ ngày</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Đến ngày</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Trạng thái</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value || 'all'} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Ngân hàng</label>
              <select
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
              >
                {BANKS.map((b) => (
                  <option key={b.value || 'all'} value={b.value}>{b.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Mã GD / Đơn hàng</label>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm kiếm..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium"
              >
                {exporting ? 'Đang xuất...' : 'Xuất CSV'}
              </button>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Statistics cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardBody>
              <p className="text-sm text-slate-500 dark:text-slate-400">Tổng doanh thu</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{formatVnd(stats.totalRevenue)}</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-sm text-slate-500 dark:text-slate-400">Tổng giao dịch</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stats.totalTransactions} GD</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-sm text-slate-500 dark:text-slate-400">Thành công</p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">{stats.successCount} GD</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="text-sm text-slate-500 dark:text-slate-400">Tỉ lệ thành công</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stats.successRate}%</p>
            </CardBody>
          </Card>
        </div>
      )}

      {/* Table */}
      <Card>
        <CardHeader title="Danh sách giao dịch" />
        <CardBody>
          {loading ? (
            <p className="text-slate-500 dark:text-slate-400 py-8 text-center">Đang tải...</p>
          ) : !list ? (
            <p className="text-slate-500 dark:text-slate-400 py-8 text-center">Không có dữ liệu</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700">
                      <th className="py-2 pr-4 font-semibold text-slate-700 dark:text-slate-300">Mã GD</th>
                      <th className="py-2 pr-4 font-semibold text-slate-700 dark:text-slate-300">Mã đơn hàng</th>
                      <th className="py-2 pr-4 font-semibold text-slate-700 dark:text-slate-300">Số tiền</th>
                      <th className="py-2 pr-4 font-semibold text-slate-700 dark:text-slate-300">Ngân hàng</th>
                      <th className="py-2 pr-4 font-semibold text-slate-700 dark:text-slate-300">Trạng thái</th>
                      <th className="py-2 pr-4 font-semibold text-slate-700 dark:text-slate-300">Ngày TT</th>
                      <th className="py-2 font-semibold text-slate-700 dark:text-slate-300">Hành động</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.data.map((t) => (
                      <tr key={t.id} className="border-b border-slate-100 dark:border-slate-700/50">
                        <td className="py-3 pr-4 font-mono text-slate-900 dark:text-slate-100">{t.transactionCode}</td>
                        <td className="py-3 pr-4 text-slate-700 dark:text-slate-300">{t.orderId}</td>
                        <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">{formatVnd(t.amount)}</td>
                        <td className="py-3 pr-4 text-slate-600 dark:text-slate-400">{t.bankCode ?? '—'}</td>
                        <td className="py-3 pr-4"><StatusBadge status={t.status} /></td>
                        <td className="py-3 pr-4 text-slate-600 dark:text-slate-400">
                          {t.payDate && t.payDate.length >= 14
                            ? `${t.payDate.slice(6, 8)}/${t.payDate.slice(4, 6)}/${t.payDate.slice(0, 4)} ${t.payDate.slice(8, 10)}:${t.payDate.slice(10, 12)}`
                            : '—'}
                        </td>
                        <td className="py-3">
                          <Link
                            href={`/staff/admin/transactions/${t.id}`}
                            className="btn-link"
                          >
                            Xem chi tiết
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {list.totalPages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Trang {list.page} / {list.totalPages} — {list.total} giao dịch
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={list.page <= 1}
                      className="px-3 py-1 rounded border border-slate-300 dark:border-slate-600 disabled:opacity-50 text-sm font-medium"
                    >
                      Trước
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.min(list.totalPages, p + 1))}
                      disabled={list.page >= list.totalPages}
                      className="px-3 py-1 rounded border border-slate-300 dark:border-slate-600 disabled:opacity-50 text-sm font-medium"
                    >
                      Sau
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardBody>
      </Card>
    </div>
  )
}
