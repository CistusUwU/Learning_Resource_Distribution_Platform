'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {
  getAdminApprovalQueue,
  approveBook,
  rejectBook,
  requestChangesBook,
  batchApproveBooks,
  type AdminApprovalQueueItem,
} from '@/lib/api'
import { Card, CardBody, CardHeader, ErrorBanner, Modal, PageHeader, Pill, PrimaryButton, SecondaryButton } from '@/components/staff/StaffUI'
import { PAGINATION_PAGE_SIZE } from '@/lib/constants'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

function coverUrl(path: string | undefined): string {
  if (!path) return ''
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`
}

export default function AdminApprovalsPage() {
  const [items, setItems] = useState<AdminApprovalQueueItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<AdminApprovalQueueItem | null>(null)
  const [open, setOpen] = useState(false)
  const [batch, setBatch] = useState<Record<number, boolean>>({})

  // Action states
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [approvingId, setApprovingId] = useState<number | null>(null)

  // Modal states for different actions
  const [rejectModalOpen, setRejectModalOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [requestChangesModalOpen, setRequestChangesModalOpen] = useState(false)
  const [changesMessage, setChangesMessage] = useState('')

  // Batch approve modal
  const [batchModalOpen, setBatchModalOpen] = useState(false)
  const [batchNote, setBatchNote] = useState('')

  const load = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await getAdminApprovalQueue()
      setItems(data || [])
    } catch (e: any) {
      setError(e?.message || 'Đã xảy ra lỗi khi tải hàng chờ')
      setItems(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = useMemo(() => {
    if (!items) return []
    const query = q.trim().toLowerCase()
    if (!query) return items
    return items.filter((it) => {
      return (
        it.book.title.toLowerCase().includes(query) ||
        it.teacher.name.toLowerCase().includes(query) ||
        it.book.author.toLowerCase().includes(query)
      )
    })
  }, [items, q])

  const [approvalPage, setApprovalPage] = useState(1)
  const paginatedFiltered = useMemo(
    () => filtered.slice((approvalPage - 1) * PAGINATION_PAGE_SIZE, approvalPage * PAGINATION_PAGE_SIZE),
    [filtered, approvalPage]
  )
  const totalApprovalPages = Math.ceil(filtered.length / PAGINATION_PAGE_SIZE)
  useEffect(() => {
    setApprovalPage(1)
  }, [q])

  const selectedBatchIds = useMemo(
    () =>
      Object.entries(batch)
        .filter(([, v]) => v)
        .map(([k]) => Number(k)),
    [batch]
  )

  const handleApprove = async () => {
    if (!selected) return
    try {
      setActionLoading(true)
      setActionError(null)
      await approveBook(selected.id)
      await load()
      setOpen(false)
      setSelected(null)
    } catch (e: any) {
      setActionError(e?.message || 'Không thể duyệt sách')
    } finally {
      setActionLoading(false)
    }
  }

  const handleApproveOne = async (item: AdminApprovalQueueItem) => {
    try {
      setApprovingId(item.id)
      setActionError(null)
      await approveBook(item.id)
      await load()
    } catch (e: any) {
      setActionError(e?.message || 'Không thể duyệt sách')
    } finally {
      setApprovingId(null)
    }
  }

  const handleReject = async () => {
    if (!selected || !rejectReason.trim()) {
      setActionError('Vui lòng nhập lý do từ chối')
      return
    }
    try {
      setActionLoading(true)
      setActionError(null)
      await rejectBook(selected.id, rejectReason.trim())
      await load()
      setOpen(false)
      setRejectModalOpen(false)
      setSelected(null)
      setRejectReason('')
    } catch (e: any) {
      setActionError(e?.message || 'Không thể từ chối sách')
    } finally {
      setActionLoading(false)
    }
  }

  const handleRequestChanges = async () => {
    if (!selected || !changesMessage.trim()) {
      setActionError('Vui lòng nhập nội dung yêu cầu chỉnh sửa')
      return
    }
    try {
      setActionLoading(true)
      setActionError(null)
      await requestChangesBook(selected.id, changesMessage.trim())
      await load()
      setOpen(false)
      setRequestChangesModalOpen(false)
      setSelected(null)
      setChangesMessage('')
    } catch (e: any) {
      setActionError(e?.message || 'Không thể gửi yêu cầu chỉnh sửa')
    } finally {
      setActionLoading(false)
    }
  }

  const handleBatchApprove = async () => {
    if (selectedBatchIds.length === 0) return
    try {
      setActionLoading(true)
      setActionError(null)
      await batchApproveBooks(selectedBatchIds, batchNote.trim() || undefined)
      await load()
      setBatchModalOpen(false)
      setBatchNote('')
      setBatch({})
    } catch (e: any) {
      setActionError(e?.message || 'Không thể duyệt hàng loạt')
    } finally {
      setActionLoading(false)
    }
  }

  const openBatchModal = () => {
    if (selectedBatchIds.length < 2) {
      setActionError('Chọn ít nhất 2 mục để duyệt hàng loạt.')
      return
    }
    setActionError(null)
    setBatchNote('')
    setBatchModalOpen(true)
  }

  const toggleItem = (id: number) => {
    setBatch((m) => ({ ...m, [id]: !m[id] }))
  }

  const selectAll = () => {
    const next: Record<number, boolean> = {}
    filtered.forEach((it) => { next[it.id] = true })
    setBatch(next)
  }

  const clearSelection = () => setBatch({})

  const allSelected = filtered.length > 0 && filtered.every((it) => batch[it.id])

  return (
    <div className="space-y-8 pb-10">
      <PageHeader
        title="Hàng chờ duyệt xuất bản"
        // subtitle="Inbox-style moderation for fast decisions. Approve, reject with reason, or request changes."
        right={
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Lọc theo sách, giảng viên, tác giả..."
              className="w-full sm:w-72 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400"
            />
            <div className="flex flex-wrap gap-2">
              <SecondaryButton onClick={load}>Làm mới</SecondaryButton>
              {filtered.length > 0 && (
                <>
                  <SecondaryButton
                    onClick={allSelected ? clearSelection : selectAll}
                  >
                    {allSelected ? 'Bỏ chọn' : 'Chọn tất cả'}
                  </SecondaryButton>
                  <PrimaryButton
                    onClick={openBatchModal}
                    disabled={selectedBatchIds.length < 2}
                  >
                    Duyệt hàng loạt {selectedBatchIds.length > 0 ? `(${selectedBatchIds.length})` : ''}
                  </PrimaryButton>
                </>
              )}
            </div>
          </div>
        }
      />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <div className="text-center py-16 text-slate-600 dark:text-slate-400 font-semibold">Đang tải...</div>
      ) : items === null ? (
        <ErrorBanner message="Đã xảy ra lỗi khi tải hàng chờ" />
      ) : items.length === 0 ? (
        <Card>
          <CardBody>
            <p className="text-slate-700 dark:text-slate-300 font-semibold">Không có mục nào đang chờ duyệt.</p>
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader
            title="Hàng chờ"
            right={
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
                  Nhấn dòng để chọn
                </span>
                <Pill tone="slate">{filtered.length} mục</Pill>
              </div>
            }
          />
          <CardBody>
            {/* List layout only */}
            <div className="divide-y divide-slate-100 dark:divide-slate-700">
              {paginatedFiltered.map((it) => {
                const isSelected = !!batch[it.id]
                return (
                  <div
                    key={it.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => toggleItem(it.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        toggleItem(it.id)
                      }
                    }}
                    className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-4 py-4 transition-all rounded-xl px-3 -mx-3 cursor-pointer select-none ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-900/30 ring-2 ring-blue-400/50 dark:ring-blue-500/50'
                        : 'hover:bg-slate-50/60 dark:hover:bg-slate-700/50'
                    }`}
                  >
                  {/* Checkbox - always visible, row click also toggles */}
                  <div className="flex items-center sm:w-10 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => {
                        e.stopPropagation()
                        setBatch((m) => ({ ...m, [it.id]: e.target.checked }))
                      }}
                      className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 cursor-pointer"
                    />
                  </div>

                  {/* Cover thumbnail */}
                  <div className="w-16 h-20 relative flex-shrink-0 bg-slate-100 dark:bg-slate-700 rounded-lg overflow-hidden">
                    {it.book.cover_image ? (
                      <Image
                        src={coverUrl(it.book.cover_image)}
                        alt={it.book.title}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-slate-400 dark:text-slate-500">
                        <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M9 4.804A7.968 7.968 0 005.5 4c-1.255 0-2.443.29-3.5.804v10A7.969 7.969 0 015.5 14c1.669 0 3.218.51 4.5 1.385A7.962 7.962 0 0114.5 14c1.255 0 2.443.29 3.5.804v-10A7.968 7.968 0 0014.5 4c-1.255 0-2.443.29-3.5.804V12a1 1 0 11-2 0V4.804z" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Book info */}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-extrabold text-slate-900 dark:text-slate-100 truncate">
                      {it.book.title}
                    </h3>
                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-400 truncate">
                      {it.book.author}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Pill tone="amber">{it.status}</Pill>
                      {it.indicators.is_new_book && <Pill tone="blue">Mới</Pill>}
                      {it.indicators.replaces_version && (
                        <Pill tone="slate">Thay thế {it.indicators.replaces_version}</Pill>
                      )}
                      {it.indicators.copyright_flag && <Pill tone="red">Bản quyền</Pill>}
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 sm:gap-6 text-sm font-semibold text-slate-600 dark:text-slate-400">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">Giảng viên</div>
                      <div>{it.teacher.name}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">Giá</div>
                      <div>{(it.book.price_vnd || 0).toLocaleString('vi-VN')}đ</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">Phiên bản</div>
                      <div className="font-extrabold text-slate-900 dark:text-slate-100">{it.book.version}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">Gửi lúc</div>
                      <div>{new Date(it.submitted_at).toLocaleString('vi-VN')}</div>
                    </div>
                  </div>

                  {/* Actions - stopPropagation so row click doesn't toggle selection */}
                  <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => handleApproveOne(it)}
                      disabled={approvingId === it.id}
                      className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 disabled:opacity-60 disabled:cursor-not-allowed focus:ring-2 focus:ring-emerald-500/20 dark:focus:ring-emerald-500/30"
                    >
                      {approvingId === it.id ? 'Đang duyệt...' : 'Duyệt'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(it)
                        setOpen(true)
                      }}
                      className="px-3 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600 focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-500/30"
                    >
                      Xem xét
                    </button>
                    <Link
                      href={`/staff/books/${it.book.id}/preview`}
                      className="inline-flex px-3 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-500/30"
                      title="Xem trước PDF"
                    >
                      Xem trước
                    </Link>
                  </div>
                </div>
                )
              })}
            </div>
            {filtered.length > PAGINATION_PAGE_SIZE && (
              <nav className="flex flex-wrap items-center justify-center gap-2 py-6 border-t border-slate-100 dark:border-slate-700 mt-4" aria-label="Phân trang">
                <button
                  type="button"
                  onClick={() => setApprovalPage((p) => Math.max(1, p - 1))}
                  disabled={approvalPage <= 1}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  « Trước
                </button>
                {Array.from({ length: totalApprovalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setApprovalPage(p)}
                    className={`min-w-[2.5rem] px-3 py-2 rounded-xl font-semibold text-sm transition-colors ${
                      approvalPage === p
                        ? 'bg-blue-600 text-white border border-blue-600'
                        : 'border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setApprovalPage((p) => Math.min(totalApprovalPages, p + 1))}
                  disabled={approvalPage >= totalApprovalPages}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Tiếp »
                </button>
              </nav>
            )}
          </CardBody>
        </Card>
      )}

      {/* Review Modal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={selected ? selected.book.title : 'Xem xét bản gửi'}
        subtitle="Nhật ký thay đổi được hiển thị rõ để bạn không cần đọc lại toàn bộ."
        width="max-w-4xl"
        footer={
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                onClick={() => {
                  setActionError(null)
                  setRejectReason('')
                  setRejectModalOpen(true)
                }}
                disabled={actionLoading}
              >
                Từ chối
              </SecondaryButton>
              <SecondaryButton
                onClick={() => {
                  setActionError(null)
                  setChangesMessage('')
                  setRequestChangesModalOpen(true)
                }}
                disabled={actionLoading}
              >
                Yêu cầu chỉnh sửa
              </SecondaryButton>
            </div>
            <div className="flex gap-2">
              <SecondaryButton
                onClick={() => {
                  setOpen(false)
                  setActionError(null)
                }}
                disabled={actionLoading}
              >
                Đóng
              </SecondaryButton>
              <PrimaryButton onClick={handleApprove} disabled={actionLoading}>
                {actionLoading ? 'Đang xử lý...' : 'Duyệt'}
              </PrimaryButton>
            </div>
          </div>
        }
      >
        {!selected ? (
          <ErrorBanner message="Đã xảy ra lỗi khi tải hàng chờ" />
        ) : (
          <div className="space-y-6">
            {actionError && <ErrorBanner message={actionError} />}
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-4">
              <p className="text-xs font-extrabold uppercase tracking-widest text-amber-900 dark:text-amber-300">
                Nhật ký thay đổi
              </p>
              <p className="mt-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
                {selected.change_log || 'Chưa có nhật ký thay đổi.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  Giảng viên
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {selected.teacher.name}
                </p>
                {selected.teacher.department && (
                  <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {selected.teacher.department}
                  </p>
                )}
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  Phiên bản
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {selected.book.version}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  Gửi lúc
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {new Date(selected.submitted_at).toLocaleString('vi-VN')}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Chi tiết sách</p>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700/50 p-6 space-y-4">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
                    Tiêu đề
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{selected.book.title}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
                      Tác giả
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {selected.book.author}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
                      Giá
                    </p>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                      {(selected.book.price_vnd || 0).toLocaleString('vi-VN')}đ
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
                      Trạng thái
                    </p>
                    <Pill tone="amber">{selected.status}</Pill>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 mb-2">Loại</p>
                    <Pill
                      tone={
                        selected.book.type === 'Main'
                          ? 'blue'
                          : selected.book.type === 'Supplementary'
                            ? 'amber'
                            : 'slate'
                      }
                    >
                      {selected.book.type === 'Main'
                        ? 'Chính'
                        : selected.book.type === 'Supplementary'
                          ? 'Bổ sung'
                          : selected.book.type === 'Reference'
                            ? 'Tham khảo'
                            : selected.book.type}
                    </Pill>
                  </div>
                </div>
                {selected.book.tags && selected.book.tags.length > 0 && (
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
                      Nhãn
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {selected.book.tags.map((tag) => (
                        <Pill key={tag} tone="slate">
                          {tag}
                        </Pill>
                      ))}
                    </div>
                  </div>
                )}
                {selected.book.description && (
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
                      Mô tả
                    </p>
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                      {selected.book.description}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {(selected.indicators.is_new_book ||
              selected.indicators.replaces_version ||
              selected.indicators.copyright_flag) && (
              <div className="space-y-4">
                <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  Chỉ báo & cờ
                </p>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700/50 p-4 space-y-3">
                  {selected.indicators.is_new_book && (
                    <div className="flex items-start gap-3">
                      <Pill tone="blue">Sách mới</Pill>
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        Đây là bản gửi sách hoàn toàn mới.
                      </p>
                    </div>
                  )}
                  {selected.indicators.replaces_version && (
                    <div className="flex items-start gap-3">
                      <Pill tone="amber">Thay thế {selected.indicators.replaces_version}</Pill>
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        Phiên bản này thay thế bản cũ. Vui lòng xem kỹ thay đổi.
                      </p>
                    </div>
                  )}
                  {selected.indicators.copyright_flag && (
                    <div className="flex items-start gap-3">
                      <Pill tone="red">Cảnh báo bản quyền</Pill>
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        Bản gửi được đánh dấu có thể liên quan bản quyền. Vui lòng rà soát kỹ.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700/50 p-4">
              <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                Xem trước
              </p>
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                Mở PDF trong tab mới để xem xét bản gửi.
              </p>
              <Link
                href={selected ? `/staff/books/${selected.book.id}/preview` : '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 mt-3 px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-sm font-extrabold hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                  />
                </svg>
                Mở xem trước PDF
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Modal */}
      <Modal
        open={rejectModalOpen}
        onClose={() => {
          setRejectModalOpen(false)
          setRejectReason('')
          setActionError(null)
        }}
        title="Từ chối bản gửi sách"
        subtitle="Vui lòng nêu rõ lý do để tác giả chỉnh sửa."
        width="max-w-2xl"
        footer={
          <div className="flex justify-end gap-2">
            <SecondaryButton
              onClick={() => {
                setRejectModalOpen(false)
                setRejectReason('')
                setActionError(null)
              }}
              disabled={actionLoading}
            >
              Hủy
            </SecondaryButton>
            <PrimaryButton
              onClick={handleReject}
              disabled={actionLoading || !rejectReason.trim()}
            >
              {actionLoading ? 'Đang từ chối...' : 'Từ chối sách'}
            </PrimaryButton>
          </div>
        }
      >
        <div className="space-y-4">
          {actionError && <ErrorBanner message={actionError} />}
          <div>
            <label className="block text-sm font-extrabold text-slate-900 dark:text-slate-100 mb-2">
              Lý do từ chối <span className="text-red-500 dark:text-red-400">*</span>
            </label>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Giải thích lý do từ chối sách này..."
              rows={6}
              className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 resize-none"
            />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-semibold">
              Nêu cụ thể phần cần sửa hoặc lý do bản gửi chưa đạt yêu cầu.
            </p>
          </div>
        </div>
      </Modal>

      {/* Request Changes Modal */}
      <Modal
        open={requestChangesModalOpen}
        onClose={() => {
          setRequestChangesModalOpen(false)
          setChangesMessage('')
          setActionError(null)
        }}
        title="Yêu cầu chỉnh sửa"
        subtitle="Sách sẽ được trả về trạng thái nháp kèm phản hồi của bạn."
        width="max-w-2xl"
        footer={
          <div className="flex justify-end gap-2">
            <SecondaryButton
              onClick={() => {
                setRequestChangesModalOpen(false)
                setChangesMessage('')
                setActionError(null)
              }}
              disabled={actionLoading}
            >
              Hủy
            </SecondaryButton>
            <PrimaryButton
              onClick={handleRequestChanges}
              disabled={actionLoading || !changesMessage.trim()}
            >
              {actionLoading ? 'Đang gửi...' : 'Gửi yêu cầu chỉnh sửa'}
            </PrimaryButton>
          </div>
        }
      >
        <div className="space-y-4">
          {actionError && <ErrorBanner message={actionError} />}
          <div>
            <label className="block text-sm font-extrabold text-slate-900 dark:text-slate-100 mb-2">
              Nội dung cần chỉnh <span className="text-red-500 dark:text-red-400">*</span>
            </label>
            <textarea
              value={changesMessage}
              onChange={(e) => setChangesMessage(e.target.value)}
              placeholder="Mô tả các thay đổi cần thực hiện..."
              rows={6}
              className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 resize-none"
            />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-semibold">
              Tác giả có thể chỉnh sửa và gửi lại dựa trên phản hồi của bạn.
            </p>
          </div>
        </div>
      </Modal>

      {/* Batch Approve Modal */}
      <Modal
        open={batchModalOpen}
        onClose={() => {
          setBatchModalOpen(false)
          setBatchNote('')
          setActionError(null)
        }}
        title="Duyệt hàng loạt"
        subtitle={`Duyệt ${selectedBatchIds.length} mục đã chọn cùng lúc. Ghi chú (nếu có) sẽ được lưu.`}
        width="max-w-2xl"
        footer={
          <div className="flex justify-end gap-2">
            <SecondaryButton
              onClick={() => {
                setBatchModalOpen(false)
                setBatchNote('')
                setActionError(null)
              }}
              disabled={actionLoading}
            >
              Hủy
            </SecondaryButton>
            <PrimaryButton onClick={handleBatchApprove} disabled={actionLoading}>
              {actionLoading ? 'Đang duyệt...' : `Duyệt ${selectedBatchIds.length} mục`}
            </PrimaryButton>
          </div>
        }
      >
        <div className="space-y-4">
          {actionError && <ErrorBanner message={actionError} />}
          <div>
            <label className="block text-sm font-extrabold text-slate-900 dark:text-slate-100 mb-2">
              Ghi chú (không bắt buộc)
            </label>
            <textarea
              value={batchNote}
              onChange={(e) => setBatchNote(e.target.value)}
              placeholder="Thêm ghi chú cho đợt duyệt hàng loạt này..."
              rows={4}
              className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 resize-none"
            />
          </div>
        </div>
      </Modal>
    </div>
  )
}
