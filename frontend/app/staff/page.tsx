'use client'

import { useEffect, useState } from 'react'
import { getCurrentUser, getStaffDashboardWidgets, type User } from '@/lib/api'
import { Card, CardBody, CardHeader, DevNotice, ErrorBanner, PageHeader, Pill } from '@/components/staff/StaffUI'

export default function StaffDashboardPage() {
  const [user, setUser] = useState<User | null>(null)
  const [widgets, setWidgets] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true)
        setError(null)
        const [u, w] = await Promise.all([getCurrentUser(), getStaffDashboardWidgets()])
        setUser(u)
        setWidgets(w)
      } catch (e: any) {
        setError(e?.message || 'error something')
      } finally {
        setLoading(false)
      }
    }
    run()
  }, [])

  const isAdmin = !!user?.isAdmin

  return (
    <div className="space-y-8 pb-10">
      <div className="rounded-[2.5rem] bg-[#0F172A] dark:bg-slate-800/80 relative overflow-hidden p-6 sm:p-10 border border-slate-800 dark:border-slate-600">
        <div className="absolute top-[-10%] right-[-10%] w-[520px] h-[520px] bg-blue-600/20 rounded-full blur-3xl" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[420px] h-[420px] bg-indigo-600/20 rounded-full blur-3xl" />
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-6">
            <div>
              <p className="text-sm font-bold text-slate-400 dark:text-slate-500">Chào mừng quay lại</p>
              <h1 className="mt-2 text-3xl sm:text-5xl font-extrabold leading-tight text-white">
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">
                  Bảng tổng quan giảng viên
                </span>
              </h1>
              <p className="mt-3 text-slate-400 dark:text-slate-500 text-sm sm:text-lg leading-relaxed max-w-2xl">
                Tải lên và quản lý giáo trình, kiểm soát phạm vi hiển thị và theo dõi quy trình duyệt, cập nhật sách.
              </p>
            </div>
            <div className="hidden lg:flex flex-col items-end gap-2">
              {isAdmin ? <Pill tone="amber">Quản trị viên</Pill> : <Pill tone="slate">Giảng viên</Pill>}
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">{user?.full_name || ''}</p>
            </div>
          </div>
        </div>
      </div>

      <PageHeader
        title={isAdmin ? 'Tổng quan hệ thống' : 'Không gian làm việc'}
        subtitle={
          isAdmin
            ? 'Quy trình giống giảng viên, thêm quyền duyệt, quản lý và điều hành hệ thống.'
            : 'Tải lên và quản lý giáo trình, theo dõi quy trình duyệt và cập nhật sách.'
        }
      />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <div className="text-center py-16 text-slate-600 dark:text-slate-400 font-semibold">Đang tải...</div>
      ) : !widgets ? (
        <ErrorBanner message="error something" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader title="Giáo trình của giảng viên" />
            <CardBody>
              <p className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">{widgets.my_books}</p>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Bao gồm bản nháp, sách chờ duyệt và đã duyệt.</p>
            </CardBody>
          </Card>
          {isAdmin ? (
            <Card>
              <CardHeader title="Giáo trình đang chờ duyệt" right={<Pill tone="amber">Quản trị viên</Pill>} />
              <CardBody>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">{widgets.pending_approvals ?? 0}</p>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Hàng chờ duyệt hiển thị dạng danh sách dễ theo dõi.</p>
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardHeader title="Gợi ý tiếp theo" />
              <CardBody>
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 font-semibold">
                  <li>Gửi giáo trình để duyệt</li>
                </ul>
              </CardBody>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}


