'use client'

import { useEffect, useState } from 'react'
import { getAdminTagsAndCategories, createTag, updateTag, deprecateTag, mergeTags, type AdminCategoryNode, type AdminTag } from '@/lib/api'
import { Card, CardBody, CardHeader, ErrorBanner, PageHeader, Pill, PrimaryButton, SecondaryButton } from '@/components/staff/StaffUI'

function CategoryTree({ node, depth = 0 }: { node: AdminCategoryNode; depth?: number }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2" style={{ paddingLeft: depth * 12 }}>
        <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{node.name}</span>
      </div>
      {node.children?.map((c) => (
        <CategoryTree key={c.id} node={c} depth={depth + 1} />
      ))}
    </div>
  )
}

interface CreateTagModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

function CreateTagModal({ onClose, onSuccess }: CreateTagModalProps) {
  const [name, setName] = useState('')
  const [type, setType] = useState<'SUBJECT' | 'SKILL' | 'LEVEL'>('SUBJECT')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Vui lòng nhập tên nhãn')
      return
    }

    try {
      setLoading(true)
      setError(null)
      await createTag(name.trim(), type, description.trim() || undefined)
      onSuccess()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Không thể tạo nhãn')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-700">
        <h2 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mb-4">Tạo nhãn mới</h2>
        
        {error && <ErrorBanner message={error} />}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-extrabold text-slate-700 dark:text-slate-200 mb-2">Tên nhãn *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ví dụ: Học máy"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-extrabold text-slate-700 dark:text-slate-200 mb-2">Loại *</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'SUBJECT' | 'SKILL' | 'LEVEL')}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            >
              <option value="SUBJECT">Môn học</option>
              <option value="SKILL">Kỹ năng</option>
              <option value="LEVEL">Cấp độ</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-extrabold text-slate-700 dark:text-slate-200 mb-2">Mô tả (không bắt buộc)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Mô tả ngắn gọn về nhãn..."
              rows={3}
              disabled={loading}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <SecondaryButton onClick={onClose} disabled={loading} className="flex-1">
              Hủy
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={loading} className="flex-1">
              {loading ? 'Đang tạo...' : 'Tạo nhãn'}
            </PrimaryButton>
          </div>
        </form>
      </div>
    </div>
  )
}

interface EditTagModalProps {
  tag: AdminTag;
  onClose: () => void;
  onSuccess: () => void;
}

function EditTagModal({ tag, onClose, onSuccess }: EditTagModalProps) {
  const [name, setName] = useState(tag.name)
  const [description, setDescription] = useState<string>(tag.type || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Vui lòng nhập tên nhãn')
      return
    }

    try {
      setLoading(true)
      setError(null)
      await updateTag(tag.id, name.trim(), description.trim() || undefined)
      onSuccess()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Không thể cập nhật nhãn')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-700">
        <h2 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mb-4">Đổi tên nhãn</h2>
        
        {error && <ErrorBanner message={error} />}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-extrabold text-slate-700 dark:text-slate-200 mb-2">Tên nhãn *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-extrabold text-slate-700 dark:text-slate-200 mb-2">Mô tả (không bắt buộc)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              disabled={loading}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <SecondaryButton onClick={onClose} disabled={loading} className="flex-1">
              Hủy
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={loading} className="flex-1">
              {loading ? 'Đang lưu...' : 'Lưu thay đổi'}
            </PrimaryButton>
          </div>
        </form>
      </div>
    </div>
  )
}

interface ManageTagModalProps {
  tag: AdminTag;
  allTags: AdminTag[];
  onClose: () => void;
  onSuccess: () => void;
}

function ManageTagModal({ tag, allTags, onClose, onSuccess }: ManageTagModalProps) {
  const [action, setAction] = useState<'deprecate' | 'merge'>('deprecate')
  const [targetTag, setTargetTag] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const availableTags = allTags.filter(t => t.id !== tag.id && t.status === 'active')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (action === 'merge' && !targetTag) {
      setError('Vui lòng chọn nhãn đích')
      return
    }

    try {
      setLoading(true)
      setError(null)

      if (action === 'deprecate') {
        await deprecateTag(tag.id)
      } else {
        await mergeTags(tag.name, targetTag)
      }

      onSuccess()
      onClose()
    } catch (err: any) {
      setError(err?.message || (action === 'deprecate' ? 'Không thể ngừng sử dụng nhãn' : 'Không thể gộp nhãn'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-700">
        <h2 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mb-4">Quản lý nhãn: {tag.name}</h2>
        
        {error && <ErrorBanner message={error} />}
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-extrabold text-slate-700 dark:text-slate-200 mb-2">Thao tác</label>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value as 'deprecate' | 'merge')}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            >
              <option value="deprecate">Ngừng sử dụng (đánh dấu không hoạt động)</option>
              <option value="merge">Gộp vào nhãn khác</option>
            </select>
          </div>

          {action === 'merge' && (
            <div>
              <label className="block text-sm font-extrabold text-slate-700 dark:text-slate-200 mb-2">Nhãn đích *</label>
              <select
                value={targetTag}
                onChange={(e) => setTargetTag(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              >
                <option value="">Chọn nhãn...</option>
                {availableTags.map(t => (
                  <option key={t.id} value={t.name}>{t.name} (dùng {t.usage_count} lần)</option>
                ))}
              </select>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                Mọi tham chiếu tới "{tag.name}" sẽ chuyển sang nhãn đã chọn, và "{tag.name}" sẽ được đánh dấu ngừng sử dụng.
              </p>
            </div>
          )}

          {action === 'deprecate' && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/30 p-4">
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Nhãn này sẽ được đánh dấu ngừng sử dụng và ẩn khỏi nội dung mới. Các tham chiếu hiện có vẫn được giữ.
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <SecondaryButton onClick={onClose} disabled={loading} className="flex-1">
              Hủy
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={loading} className="flex-1">
              {loading ? 'Đang xử lý...' : action === 'deprecate' ? 'Ngừng sử dụng' : 'Gộp nhãn'}
            </PrimaryButton>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function AdminTagsPage() {
  const [tags, setTags] = useState<AdminTag[] | null>(null)
  const [cats, setCats] = useState<AdminCategoryNode[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingTag, setEditingTag] = useState<AdminTag | null>(null)
  const [managingTag, setManagingTag] = useState<AdminTag | null>(null)

  const load = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await getAdminTagsAndCategories()
      setTags(data.tags || [])
      setCats(data.categories || [])
    } catch (e: any) {
      setError(e?.message || 'Không thể kết nối cơ sở dữ liệu')
      setTags(null)
      setCats(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const nothing = tags && cats && tags.length === 0 && cats.length === 0

  return (
    <>
      {showCreateModal && (
        <CreateTagModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={load}
        />
      )}

      {editingTag && (
        <EditTagModal
          tag={editingTag}
          onClose={() => setEditingTag(null)}
          onSuccess={load}
        />
      )}

      {managingTag && tags && (
        <ManageTagModal
          tag={managingTag}
          allTags={tags}
          onClose={() => setManagingTag(null)}
          onSuccess={load}
        />
      )}

      <div className="space-y-8 pb-10">
        <PageHeader
          title="Quản lý nhãn / danh mục"
          subtitle="Tránh loạn nhãn: thêm sửa đơn giản, không xóa cứng, luôn hiển thị mức độ sử dụng."
          right={
            <div className="flex gap-2">
              <SecondaryButton onClick={load}>Làm mới</SecondaryButton>
              <PrimaryButton onClick={() => setShowCreateModal(true)}>Tạo nhãn</PrimaryButton>
            </div>
          }
        />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <div className="text-center py-16 text-slate-600 dark:text-slate-300 font-semibold">Đang tải...</div>
      ) : tags === null || cats === null ? (
        <ErrorBanner message="Không thể kết nối cơ sở dữ liệu" />
      ) : nothing ? (
        <Card>
          <CardBody>
            <p className="text-slate-700 dark:text-slate-300 font-semibold">Chưa có nhãn hoặc danh mục nào.</p>
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader title="Nhãn" />
            <CardBody>
              <div className="space-y-3">
                {tags!.map((t) => (
                  <div key={t.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800/60 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">{t.name}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-300">Loại: {t.type}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-300">Sử dụng: {t.usage_count}</p>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-2">
                      <Pill tone={t.status === 'active' ? 'emerald' : 'amber'}>{t.status}</Pill>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingTag(t)}
                          className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                          disabled={t.status === 'deprecated'}
                        >
                          Đổi tên
                        </button>
                        <button
                          type="button"
                          onClick={() => setManagingTag(t)}
                          className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                          disabled={t.status === 'deprecated'}
                        >
                          Quản lý
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 rounded-2xl border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/30 p-4">
                <p className="text-sm font-extrabold text-amber-900 dark:text-amber-200">Nên tránh</p>
                <ul className="mt-2 text-sm font-semibold text-amber-900/90 dark:text-amber-200/90 space-y-1">
                  <li>Để giảng viên tạo nhãn tùy ý không kiểm soát</li>
                  <li>Xóa cứng nhãn (làm hỏng tham chiếu)</li>
                  <li>Không theo dõi mức độ sử dụng</li>
                </ul>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Cây danh mục" />
            <CardBody>
              <div className="space-y-4">
                {cats!.map((c) => (
                  <CategoryTree key={c.id} node={c} />
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      )}
      </div>
    </>
  )
}


