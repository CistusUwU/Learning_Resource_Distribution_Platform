'use client'

import { useEffect, useState } from 'react'
import { getStaffAnalytics, type StaffAnalyticsSummary } from '@/lib/api'
import { Card, CardBody, CardHeader, ErrorBanner, PageHeader, Pill, SecondaryButton } from '@/components/staff/StaffUI'

export default function StaffAnalyticsPage() {
  const [data, setData] = useState<StaffAnalyticsSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    try {
      setLoading(true)
      setError(null)
      const d = await getStaffAnalytics()
      setData(d)
    } catch (e: any) {
      setError(e?.message || 'Không thể tải dữ liệu thống kê')
      setData(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // auto refetch every 15s (not realtime)
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="space-y-8 pb-10">
      <PageHeader
        title="Thống kê truy cập"
        right={<SecondaryButton onClick={load}>Làm mới</SecondaryButton>}
      />

      {error && <ErrorBanner message={error.includes('analytics') ? error : 'Không thể tải dữ liệu thống kê'} />}

      {loading ? (
        <div className="text-center py-16 text-slate-600 dark:text-slate-400 font-semibold">Đang tải...</div>
      ) : !data ? (
        <ErrorBanner message="Không thể tải dữ liệu thống kê" />
      ) : data.most_accessed.length === 0 && data.least_accessed.length === 0 && data.weekly_trends.length === 0 ? (
        <Card>
          <CardBody>
            <p className="text-slate-700 dark:text-slate-300 font-semibold">Chưa có dữ liệu thống kê trong hệ thống</p>
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader title="Sách truy cập nhiều nhất" />
            <CardBody>
              <div className="space-y-3">
                {data.most_accessed.map((b) => (
                  <div key={b.book_id} className="flex items-center justify-between gap-4 p-3 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                    <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">{b.title}</p>
                    <Pill tone="blue">{b.count}</Pill>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Sách truy cập ít nhất" />
            <CardBody>
              <div className="space-y-3">
                {data.least_accessed.map((b) => (
                  <div key={b.book_id} className="flex items-center justify-between gap-4 p-3 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                    <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">{b.title}</p>
                    <Pill tone="amber">{b.count}</Pill>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Xu hướng truy cập theo tuần" />
            <CardBody>
              <div className="space-y-3">
                {data.weekly_trends.map((w) => (
                  <div key={w.week_label} className="space-y-1">
                    <div className="flex items-center justify-between text-sm font-semibold text-slate-700 dark:text-slate-300">
                      <span>{w.week_label}</span>
                      <span className="font-extrabold text-slate-900 dark:text-slate-100">{w.accesses}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-600 overflow-hidden">
                      <div className="h-full bg-blue-600 dark:bg-blue-500" style={{ width: `${Math.min(100, (w.accesses / 600) * 100)}%` }} />
                    </div>
                  </div>
                ))}
                <p className="pt-3 text-xs text-slate-400 dark:text-slate-500 font-semibold">Biểu đồ dạng thanh đơn giản (chưa dùng thư viện biểu đồ).</p>
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  )
}


