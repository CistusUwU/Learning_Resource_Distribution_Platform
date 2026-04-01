'use client'

import { useEffect, useState } from 'react'
import { getAdminStaffList, type AdminStaffRow } from '@/lib/api'
import { Card, CardBody, CardHeader, ErrorBanner, Modal, PageHeader, Pill, PrimaryButton, SecondaryButton } from '@/components/staff/StaffUI'

export default function AdminStaffPermissionsPage() {
  const [rows, setRows] = useState<AdminStaffRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<AdminStaffRow | null>(null)
  const [open, setOpen] = useState(false)

  const load = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await getAdminStaffList()
      setRows(data || [])
    } catch (e: any) {
      setError(e?.message || 'Đã xảy ra lỗi khi tải danh sách')
      setRows(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div className="space-y-8 pb-10">
      <PageHeader
        title="Quyền cán bộ"
        subtitle="Thao tác nguy hiểm cần xác nhận rõ ràng; quản trị viên không được tự xóa chính mình."
        right={<SecondaryButton onClick={load}>Làm mới</SecondaryButton>}
      />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <div className="text-center py-16 text-slate-600 dark:text-slate-300 font-semibold">Đang tải...</div>
      ) : rows === null ? (
        <ErrorBanner message="Đã xảy ra lỗi khi tải danh sách" />
      ) : rows.length === 0 ? (
        <Card>
          <CardBody>
            <p className="text-slate-700 dark:text-slate-300 font-semibold">Chưa có cán bộ nào.</p>
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader title="Danh sách cán bộ" />
          <CardBody>
            <div className="overflow-x-auto">
              <table className="min-w-[980px] w-full text-left">
                <thead>
                  <tr className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-700">
                    <th className="py-3 pr-4">Họ tên</th>
                    <th className="py-3 pr-4">Đơn vị</th>
                    <th className="py-3 pr-4">Vai trò hệ thống</th>
                    <th className="py-3 pr-4">Trạng thái</th>
                    <th className="py-3 pr-4">Sách</th>
                    <th className="py-3 pr-4">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-700/30">
                      <td className="py-4 pr-4 text-sm font-extrabold text-slate-900 dark:text-slate-100">{r.name}</td>
                      <td className="py-4 pr-4 text-sm font-semibold text-slate-700 dark:text-slate-300">{r.department || '—'}</td>
                      <td className="py-4 pr-4">
                        <Pill tone={r.system_role === 'ADMIN' ? 'amber' : 'slate'}>{r.system_role}</Pill>
                      </td>
                      <td className="py-4 pr-4">
                        <Pill tone={r.status === 'active' ? 'emerald' : 'red'}>{r.status}</Pill>
                      </td>
                      <td className="py-4 pr-4 text-sm font-semibold text-slate-700 dark:text-slate-300">{r.books_owned}</td>
                      <td className="py-4 pr-4">
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(r)
                            setOpen(true)
                          }}
                          className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-700"
                        >
                          Quản lý
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={selected ? selected.name : 'Chi tiết vai trò'}
        subtitle="Quyền hạn và thao tác an toàn"
        width="max-w-4xl"
        footer={
          selected ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <SecondaryButton onClick={() => alert('Chức năng chuyển quyền sở hữu chưa triển khai')}>Chuyển quyền sở hữu</SecondaryButton>
                <SecondaryButton onClick={() => alert('Chức năng phạm vi đơn vị chưa triển khai')}>Phạm vi đơn vị</SecondaryButton>
              </div>
              <div className="flex flex-wrap gap-2">
                <SecondaryButton onClick={() => alert('Chức năng tạm khóa (có xác nhận) chưa triển khai')}>Tạm khóa</SecondaryButton>
                <SecondaryButton onClick={() => alert('Chức năng thăng chức / thu hồi chưa triển khai')}>Thăng chức / Thu hồi</SecondaryButton>
                <PrimaryButton onClick={() => alert('Chức năng lưu chưa triển khai')}>Lưu</PrimaryButton>
              </div>
            </div>
          ) : null
        }
      >
        {!selected ? (
          <ErrorBanner message="Đã xảy ra lỗi khi tải danh sách" />
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Vai trò</p>
                <div className="mt-2">
                  <Pill tone={selected.system_role === 'ADMIN' ? 'amber' : 'slate'}>{selected.system_role}</Pill>
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Trạng thái</p>
                <div className="mt-2">
                  <Pill tone={selected.status === 'active' ? 'emerald' : 'red'}>{selected.status}</Pill>
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Phạm vi</p>
                <p className="mt-1 font-extrabold text-slate-900 dark:text-slate-100">{selected.department || '—'}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-4">
              <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400">Lịch sử thay đổi vai trò</p>
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">Chưa triển khai (dự kiến ghi trong nhật ký kiểm toán).</p>
            </div>

            <div className="rounded-2xl border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/30 p-4">
              <p className="text-sm font-extrabold text-amber-900 dark:text-amber-200">Lưu ý an toàn</p>
              <ul className="mt-2 text-sm font-semibold text-amber-900/90 dark:text-amber-200/90 space-y-1">
                <li>Không có hộp thoại xác nhận là rủi ro</li>
                <li>Quản trị viên không được tự xóa chính mình</li>
                <li>Chuyển quyền sở hữu giúp thống nhất quyền đối với sách</li>
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}


