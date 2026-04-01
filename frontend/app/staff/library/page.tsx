'use client'

import { useEffect, useMemo, useState } from 'react'
import { getGlobalLibraryBooks, type StaffBook } from '@/lib/api'
import { Card, CardBody, ErrorBanner, Modal, PageHeader, Pill, SecondaryButton } from '@/components/staff/StaffUI'
import { PAGINATION_PAGE_SIZE } from '@/lib/constants'
import Image from 'next/image'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

function coverUrl(path: string | undefined): string {
  if (!path) return ''
  const base = API_BASE
  return `${base}${path.startsWith('/') ? '' : '/'}${path}`
}

type LayoutMode = 'grid' | 'list' | 'detail'

export default function StaffGlobalLibraryPage() {
  const [books, setBooks] = useState<StaffBook[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('grid')

  const [q, setQ] = useState('')
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [selected, setSelected] = useState<StaffBook | null>(null)
  const [open, setOpen] = useState(false)

  const load = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await getGlobalLibraryBooks()
      setBooks(data || [])
    } catch (e: any) {
      setError(e?.message || 'Không thể tải danh sách sách')
      setBooks(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const allTags = useMemo(() => {
    if (!books) return []
    const tagSet = new Set<string>()
    books.forEach((b) => b.tags.forEach((t) => tagSet.add(t)))
    return Array.from(tagSet).sort()
  }, [books])

  const filtered = useMemo(() => {
    if (!books) return []
    const query = q.trim().toLowerCase()
    return books.filter((b) => {
      const matchesQuery = !query || 
        b.title.toLowerCase().includes(query) ||
        b.author.toLowerCase().includes(query) ||
        b.tags.some((t) => t.toLowerCase().includes(query))
      
      const matchesTag = !selectedTag || b.tags.includes(selectedTag)
      
      return matchesQuery && matchesTag
    })
  }, [books, q, selectedTag])

  const [libPage, setLibPage] = useState(1)
  useEffect(() => {
    setLibPage(1)
  }, [q, selectedTag])
  const paginatedFiltered = useMemo(
    () => filtered.slice((libPage - 1) * PAGINATION_PAGE_SIZE, libPage * PAGINATION_PAGE_SIZE),
    [filtered, libPage]
  )
  const totalLibPages = Math.ceil(filtered.length / PAGINATION_PAGE_SIZE)

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Thư viện chung"
        // subtitle="All approved books in the system. Browse and search the complete catalog."
        right={
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm theo tên sách, tác giả, nhãn..."
              className="w-full sm:w-72 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400"
            />
            <SecondaryButton onClick={load}>Tải lại</SecondaryButton>
          </div>
        }
      />

      {error && <ErrorBanner message={error} />}

      {/* Layout Controls & Filter Tags */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">Chế độ hiển thị:</span>
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
            <button
              onClick={() => setLayoutMode('grid')}
              className={`px-3 py-2 rounded-lg text-xs font-extrabold transition-all ${
                layoutMode === 'grid'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Lưới
            </button>
            <button
              onClick={() => setLayoutMode('list')}
              className={`px-3 py-2 rounded-lg text-xs font-extrabold transition-all ${
                layoutMode === 'list'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Danh sách
            </button>
            <button
              onClick={() => setLayoutMode('detail')}
              className={`px-3 py-2 rounded-lg text-xs font-extrabold transition-all ${
                layoutMode === 'detail'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Chi tiết
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">{filtered.length} sách</span>
        </div>
      </div>

      {/* Tag Filter */}
      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">Lọc:</span>
          <button
            onClick={() => setSelectedTag(null)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
              selectedTag === null
                ? 'bg-blue-500 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Tất cả
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => setSelectedTag(tag)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                selectedTag === tag
                  ? 'bg-blue-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {/* Loading/Error/Empty States */}
      {loading ? (
        <div className="text-center py-16 text-slate-600 dark:text-slate-400 font-semibold">Đang tải danh sách sách...</div>
      ) : books === null ? (
        <ErrorBanner message="Tải danh sách sách thất bại" />
      ) : filtered.length === 0 ? (
        <Card>
          <CardBody>
            <p className="text-center py-8 text-slate-700 dark:text-slate-300 font-semibold">
              {q || selectedTag ? 'Không có sách nào khớp với bộ lọc' : 'Không tìm thấy sách nào trong thư viện'}
            </p>
          </CardBody>
        </Card>
      ) : (
        <>
          {/* Grid Layout (Default) */}
          {layoutMode === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {paginatedFiltered.map((book) => (
                <div
                  key={book.id}
                  onClick={() => {
                    setSelected(book)
                    setOpen(true)
                  }}
                  className="group cursor-pointer bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-lg transition-all overflow-hidden"
                >
                  {/* Cover Image */}
                  <div className="aspect-[3/4] relative bg-slate-100 dark:bg-slate-700">
                    {book.cover_image ? (
                      <Image
                        src={coverUrl(book.cover_image)}
                        alt={book.title}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-slate-400 dark:text-slate-500">
                        <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M9 4.804A7.968 7.968 0 005.5 4c-1.255 0-2.443.29-3.5.804v10A7.969 7.969 0 015.5 14c1.669 0 3.218.51 4.5 1.385A7.962 7.962 0 0114.5 14c1.255 0 2.443.29 3.5.804v-10A7.968 7.968 0 0014.5 4c-1.255 0-2.443.29-3.5.804V12a1 1 0 11-2 0V4.804z" />
                        </svg>
                      </div>
                    )}
                    <div className="absolute top-2 right-2 rounded-full bg-white/85 dark:bg-slate-900/85 backdrop-blur-md px-2.5 py-1 shadow-md">
                      <Pill tone="slate">{book.version}</Pill>
                    </div>
                  </div>

                  {/* Book Info */}
                  <div className="p-4">
                    <h3 className="font-extrabold text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {book.title}
                    </h3>
                    <p className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-400 line-clamp-1">
                      {book.author}
                    </p>
                    
                    {book.tags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {book.tags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded text-xs font-semibold"
                          >
                            {tag}
                          </span>
                        ))}
                        {book.tags.length > 2 && (
                          <span className="px-2 py-0.5 text-slate-500 dark:text-slate-400 text-xs font-semibold">
                            +{book.tags.length - 2}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-3 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span>{book.download_count ?? 0} lượt tải</span>
                      {book.price_vnd && book.price_vnd > 0 && (
                        <span className="text-blue-600 dark:text-blue-400 font-extrabold">
                          {book.price_vnd.toLocaleString('vi-VN')}đ
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* List Layout (Compact) */}
          {layoutMode === 'list' && (
            <Card>
              <CardBody>
                <div className="divide-y divide-slate-100 dark:divide-slate-700">
                  {paginatedFiltered.map((book) => (
                    <div
                      key={book.id}
                      onClick={() => {
                        setSelected(book)
                        setOpen(true)
                      }}
                      className="flex items-center gap-4 py-4 hover:bg-slate-50/60 dark:hover:bg-slate-700/50 cursor-pointer transition-colors rounded-xl px-3 -mx-3"
                    >
                      {/* Cover Thumbnail */}
                      <div className="w-16 h-20 relative flex-shrink-0 bg-slate-100 dark:bg-slate-700 rounded-lg overflow-hidden">
                        {book.cover_image ? (
                          <Image
                            src={coverUrl(book.cover_image)}
                            alt={book.title}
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

                      {/* Book Info */}
                      <div className="flex-1 min-w-0">
                        <h3 className="font-extrabold text-slate-900 dark:text-slate-100 truncate">
                          {book.title}
                        </h3>
                        <p className="text-sm font-semibold text-slate-600 dark:text-slate-400 truncate">
                          {book.author}
                        </p>
                        {book.tags.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {book.tags.slice(0, 3).map((tag) => (
                              <Pill key={tag}>{tag}</Pill>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Metadata */}
                      <div className="flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-slate-400">
                        <div className="text-right">
                          <div className="text-xs text-slate-500 dark:text-slate-500">Phiên bản</div>
                          <div>{book.version}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-slate-500 dark:text-slate-500">Lượt tải</div>
                          <div>{book.download_count ?? 0}</div>
                        </div>
                        {book.price_vnd && book.price_vnd > 0 && (
                          <div className="text-right text-blue-600 dark:text-blue-400 font-extrabold">
                            {book.price_vnd.toLocaleString('vi-VN')}đ
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}

          {/* Detail Layout (MangaDex-inspired) */}
          {layoutMode === 'detail' && (
            <div className="space-y-4">
              {paginatedFiltered.map((book) => (
                <Card key={book.id}>
                  <CardBody>
                    <div
                      onClick={() => {
                        setSelected(book)
                        setOpen(true)
                      }}
                      className="flex gap-6 cursor-pointer hover:bg-slate-50/60 dark:hover:bg-slate-700/30 transition-colors rounded-xl p-4 -m-4"
                    >
                      {/* Cover Image */}
                      <div className="w-32 h-44 relative flex-shrink-0 bg-slate-100 dark:bg-slate-700 rounded-xl overflow-hidden">
                        {book.cover_image ? (
                          <Image
                            src={coverUrl(book.cover_image)}
                            alt={book.title}
                            fill
                            className="object-cover"
                            unoptimized
                          />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center text-slate-400 dark:text-slate-500">
                            <svg className="w-12 h-12" fill="currentColor" viewBox="0 0 20 20">
                              <path d="M9 4.804A7.968 7.968 0 005.5 4c-1.255 0-2.443.29-3.5.804v10A7.969 7.969 0 015.5 14c1.669 0 3.218.51 4.5 1.385A7.962 7.962 0 0114.5 14c1.255 0 2.443.29 3.5.804v-10A7.968 7.968 0 0014.5 4c-1.255 0-2.443.29-3.5.804V12a1 1 0 11-2 0V4.804z" />
                            </svg>
                          </div>
                        )}
                      </div>

                      {/* Book Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                              {book.title}
                            </h3>
                            <p className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-400">
                              By {book.author}
                            </p>
                          </div>
                          <Pill tone="emerald">{book.version}</Pill>
                        </div>

                        {book.description && (
                          <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 line-clamp-2">
                            {book.description}
                          </p>
                        )}

                        {book.tags.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {book.tags.map((tag) => (
                              <Pill key={tag}>{tag}</Pill>
                            ))}
                          </div>
                        )}

                        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
                          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                            <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                              Lượt tải
                            </div>
                            <div className="mt-1 text-lg font-extrabold text-slate-900 dark:text-slate-100">
                              {book.download_count ?? 0}
                            </div>
                          </div>
                          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                            <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                              Phân loại khóa
                            </div>
                            <div className="mt-1 text-lg font-extrabold text-slate-900 dark:text-slate-100">
                              {book.courses_used_in?.length ?? 0}
                            </div>
                          </div>
                          {book.price_vnd && book.price_vnd > 0 && (
                            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                              <div className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600 dark:text-blue-400">
                                Giá
                              </div>
                              <div className="mt-1 text-lg font-extrabold text-blue-700 dark:text-blue-300">
                                {book.price_vnd.toLocaleString('vi-VN')}đ
                              </div>
                            </div>
                          )}
                          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                              <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                                Cập nhật
                              </div>
                            <div className="mt-1 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                              {new Date(book.last_updated).toLocaleDateString('vi-VN')}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              ))}
            </div>
          )}

          {filtered.length > PAGINATION_PAGE_SIZE && (
            <nav className="flex flex-wrap items-center justify-center gap-2 py-6" aria-label="Phân trang">
              <button
                type="button"
                onClick={() => setLibPage((p) => Math.max(1, p - 1))}
                disabled={libPage <= 1}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                « Trước
              </button>
              {Array.from({ length: totalLibPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setLibPage(p)}
                  className={`min-w-[2.5rem] px-3 py-2 rounded-xl font-semibold text-sm transition-colors ${
                    libPage === p
                      ? 'bg-blue-600 text-white border border-blue-600'
                      : 'border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setLibPage((p) => Math.min(totalLibPages, p + 1))}
                disabled={libPage >= totalLibPages}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Tiếp »
              </button>
            </nav>
          )}
        </>
      )}

      {/* Enhanced Modal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={selected ? selected.title : 'Chi tiết sách'}
        subtitle="Chế độ chỉ xem từ Thư viện chung"
        width="max-w-4xl"
        footer={
          <div className="flex items-center justify-end gap-3">
            <SecondaryButton onClick={() => setOpen(false)}>Đóng</SecondaryButton>
          </div>
        }
      >
        {!selected ? (
          <ErrorBanner message="Tải chi tiết sách thất bại" />
        ) : (
          <div className="space-y-6">
            {/* Cover & Main Info */}
            <div className="flex gap-6">
              <div className="w-48 h-64 relative flex-shrink-0 bg-slate-100 dark:bg-slate-700 rounded-xl overflow-hidden">
                {selected.cover_image ? (
                  <Image
                    src={coverUrl(selected.cover_image)}
                    alt={selected.title}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-slate-400 dark:text-slate-500">
                    <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9 4.804A7.968 7.968 0 005.5 4c-1.255 0-2.443.29-3.5.804v10A7.969 7.969 0 015.5 14c1.669 0 3.218.51 4.5 1.385A7.962 7.962 0 0114.5 14c1.255 0 2.443.29 3.5.804v-10A7.968 7.968 0 0014.5 4c-1.255 0-2.443.29-3.5.804V12a1 1 0 11-2 0V4.804z" />
                    </svg>
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-4">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                    {selected.title}
                  </h2>
                  <p className="mt-2 text-lg font-semibold text-slate-600 dark:text-slate-400">
                    Tác giả: {selected.author}
                  </p>
                </div>

                {selected.description && (
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    {selected.description}
                  </p>
                )}

                <div className="flex items-center gap-3">
                  <Pill tone="emerald">Version {selected.version}</Pill>
                  <Pill tone="blue">{selected.approval_status}</Pill>
                  {selected.visibility && (
                    <Pill tone="slate">{selected.visibility}</Pill>
                  )}
                </div>

                {selected.tags.length > 0 && (
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
                      Nhãn
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {selected.tags.map((tag) => (
                        <Pill key={tag}>{tag}</Pill>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  Downloads
                </p>
                <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-slate-100">
                  {selected.download_count ?? 0}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  Phân loại khóa
                </p>
                <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-slate-100">
                  {selected.courses_used_in?.length ?? 0}
                </p>
              </div>
              {selected.price_vnd !== undefined && (
                <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                  <p className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600 dark:text-blue-400">
                    Giá
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-blue-700 dark:text-blue-300">
                    {selected.price_vnd === 0 ? 'Miễn phí' : `${selected.price_vnd.toLocaleString('vi-VN')}đ`}
                  </p>
                </div>
              )}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  Cập nhật lần cuối
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {new Date(selected.last_updated).toLocaleDateString('vi-VN')}
                </p>
              </div>
            </div>

            {/* Phân loại khóa học (giáo trình thuộc khóa nào) */}
            {selected.courses_used_in?.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 p-4">
                <p className="text-xs font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3">
                  Thuộc khóa học
                </p>
                <div className="flex flex-wrap gap-2">
                  {selected.courses_used_in.map((course) => (
                    <span
                      key={course.id}
                      className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-sm font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {course.course_code}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

