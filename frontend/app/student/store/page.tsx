'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import DashboardLayout from '@/components/DashboardLayout'
import BookCover from '@/components/BookCover'
import CartDrawer from '@/components/CartDrawer'
import FlyToCart from '@/components/FlyToCart'
import AlertModal from '@/components/AlertModal'
import { getBooks, getCategories, getAuthToken, getUserLibrary, type Book, type Category } from '@/lib/api'
import { useCart } from '@/lib/cart'
import { PAGINATION_PAGE_SIZE } from '@/lib/constants'

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedValue(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debouncedValue
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

function coverUrl(path: string | undefined | null): string {
  if (!path || path.startsWith('http')) return path || ''
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`
}

type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'title'
type LayoutMode = 'grid' | 'list'
type PurchaseFilter = 'all' | 'unpurchased' | 'purchased'

export default function StudentStorePage() {
  const router = useRouter()
  const [books, setBooks] = useState<Book[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState<number | undefined>()
  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState<SortOption>('newest')
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('grid')
  const [purchaseFilter, setPurchaseFilter] = useState<PurchaseFilter>('unpurchased')
  const [addingId, setAddingId] = useState<number | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [fly, setFly] = useState<{
    active: boolean
    startRect: DOMRect | null
    endRect: DOMRect | null
    thumbnailUrl?: string | null
  }>({ active: false, startRect: null, endRect: null })
  const [toast, setToast] = useState(false)
  const [alertModal, setAlertModal] = useState<{ open: boolean; message: string; variant: 'info' | 'success' | 'error' }>({
    open: false,
    message: '',
    variant: 'info',
  })
  const cartButtonRef = useRef<HTMLButtonElement>(null)
  const { count: cartCount, addItem } = useCart()
  const [ownedBookIds, setOwnedBookIds] = useState<Set<number>>(new Set())

  const debouncedSearch = useDebounce(search, 400)

  useEffect(() => {
    const token = getAuthToken()
    if (!token) {
      setOwnedBookIds(new Set())
      return
    }
    getUserLibrary()
      .then((lib) => setOwnedBookIds(new Set(lib.map((item) => item.book.id))))
      .catch(() => setOwnedBookIds(new Set()))
  }, [])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, categoryId, purchaseFilter])

  useEffect(() => {
    const loadBooks = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await getBooks({
          search: debouncedSearch || undefined,
          categoryId,
          page,
          limit: PAGINATION_PAGE_SIZE,
        })
        setBooks(res.books)
        setTotal(res.total)
      } catch (e: any) {
        setError(e?.message || 'Không thể tải danh sách sách')
        setBooks([])
      } finally {
        setLoading(false)
      }
    }
    loadBooks()
  }, [debouncedSearch, categoryId, page])

  const loadCategories = async () => {
    try {
      const data = await getCategories()
      setCategories(data)
    } catch {
      setCategories([])
    }
  }

  useEffect(() => {
    loadCategories()
  }, [])

  const sortedBooks = useMemo(() => {
    const arr = [...books]
    switch (sortBy) {
      case 'price_asc':
        return arr.sort((a, b) => (a.price ?? 0) - (b.price ?? 0))
      case 'price_desc':
        return arr.sort((a, b) => (b.price ?? 0) - (a.price ?? 0))
      case 'title':
        return arr.sort((a, b) => a.title.localeCompare(b.title))
      case 'newest':
      default:
        return arr.sort((a, b) => {
          const da = a.created_at ? new Date(a.created_at).getTime() : 0
          const db = b.created_at ? new Date(b.created_at).getTime() : 0
          return db - da
        })
    }
  }, [books, sortBy])

  const filteredBooks = useMemo(() => {
    if (purchaseFilter === 'all') return sortedBooks
    if (purchaseFilter === 'purchased') return sortedBooks.filter((b) => ownedBookIds.has(b.id))
    return sortedBooks.filter((b) => !ownedBookIds.has(b.id))
  }, [sortedBooks, purchaseFilter, ownedBookIds])

  const handleAddToCart = (book: Book, addButton: HTMLElement) => {
    const token = getAuthToken()
    if (!token) {
      router.push('/login')
      return
    }

    setAddingId(book.id)
    try {
      const added = addItem(book)
      if (!added) {
        setAlertModal({ open: true, message: 'Bạn chỉ được mua 1 bản sao cho mỗi quyển sách/giáo trình', variant: 'info' })
      } else {
        const startRect = addButton.getBoundingClientRect()
        const endRect = cartButtonRef.current?.getBoundingClientRect() ?? null
        setFly({
          active: true,
          startRect,
          endRect,
          thumbnailUrl: coverUrl(book.thumbnail_url) || null,
        })
        setToast(true)
        setTimeout(() => setToast(false), 2000)
      }
    } catch (e: any) {
      setAlertModal({ open: true, message: e?.message || 'Lỗi khi thêm vào giỏ hàng', variant: 'error' })
    } finally {
      setAddingId(null)
    }
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-10">
        <div className="space-y-6 pb-10">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                Thư viện giáo trình
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                Khám phá và mua sách đã được phê duyệt
              </p>
            </div>
            <button
              ref={cartButtonRef}
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-2xl font-bold text-sm shadow-lg shadow-blue-500/25 transition-all active:scale-95"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              Giỏ hàng {cartCount > 0 && `(${cartCount})`}
            </button>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="relative flex-1">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên sách, mô tả..."
                className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-2xl pl-10 pr-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 dark:focus:border-blue-400"
              />
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={categoryId ?? ''}
                onChange={(e) => setCategoryId(e.target.value ? parseInt(e.target.value) : undefined)}
                className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                <option value="">Tất cả danh mục</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                value={purchaseFilter}
                onChange={(e) => setPurchaseFilter(e.target.value as PurchaseFilter)}
                className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                aria-label="Lọc theo trạng thái mua"
              >
                <option value="all">Tất cả</option>
                <option value="unpurchased">Chưa mua</option>
                <option value="purchased">Đã mua</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                <option value="newest">Mới nhất</option>
                <option value="price_asc">Giá thấp → cao</option>
                <option value="price_desc">Giá cao → thấp</option>
                <option value="title">Tên A-Z</option>
              </select>
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
                <button
                  onClick={() => setLayoutMode('grid')}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                    layoutMode === 'grid'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Lưới
                </button>
                <button
                  onClick={() => setLayoutMode('list')}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                    layoutMode === 'list'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Danh sách
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl px-4 py-3 text-red-700 dark:text-red-300 font-semibold">
              {error}
            </div>
          )}

          {loading ? (
            <div className="text-center py-20 text-slate-600 dark:text-slate-400 font-semibold">
              Đang tải sách...
            </div>
          ) : sortedBooks.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center">
              <svg className="w-16 h-16 mx-auto text-slate-300 dark:text-slate-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.206 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.794 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.794 5 16.5 5c1.706 0 3.332.477 4.5 1.253v13C19.832 18.477 18.206 18 16.5 18s-3.332.477-4.5 1.253" />
              </svg>
              <p className="text-slate-600 dark:text-slate-400 font-semibold">
                {search || categoryId ? 'Không có sách phù hợp với bộ lọc' : 'Chưa có sách trong thư viện'}
              </p>
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center">
              <svg className="w-16 h-16 mx-auto text-slate-300 dark:text-slate-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.206 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.794 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.794 5 16.5 5c1.706 0 3.332.477 4.5 1.253v13C19.832 18.477 18.206 18 16.5 18s-3.332.477-4.5 1.253" />
              </svg>
              <p className="text-slate-600 dark:text-slate-400 font-semibold">
                {purchaseFilter === 'purchased'
                  ? 'Không có sách đã mua trên trang này'
                  : purchaseFilter === 'unpurchased'
                    ? 'Không có sách chưa mua trên trang này'
                    : 'Không có sách phù hợp với bộ lọc'}
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                {purchaseFilter === 'all'
                  ? `${total} sách`
                  : `Hiển thị ${filteredBooks.length} sách trên trang này (${total} sách trong hệ thống)`}
              </p>

              {layoutMode === 'grid' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {filteredBooks.map((book) => (
                    <div
                      key={book.id}
                      className="group bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-xl transition-all overflow-hidden"
                    >
                      <Link href={`/books/${book.id}`} className="block">
                        <div className="aspect-[3/4] relative bg-slate-100 dark:bg-slate-700">
                          <BookCover
                            src={coverUrl(book.thumbnail_url)}
                            alt={book.title}
                            className="w-full h-full object-cover"
                            title={book.title}
                          />
                          {book.category && (
                            <div className="absolute top-2 left-2 bg-blue-600 text-white px-2.5 py-1 rounded-full text-[10px] font-bold uppercase">
                              {book.category.name}
                            </div>
                          )}
                          {ownedBookIds.has(book.id) && (
                            <div className="absolute top-2 right-2 bg-emerald-600 text-white px-2.5 py-1 rounded-full text-[10px] font-bold shadow-md">
                              Đã mua
                            </div>
                          )}
                        </div>
                        <div className="p-4">
                          <h3 className="font-bold text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                            {book.title}
                          </h3>
                          <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-400 line-clamp-1">
                            {book.author}
                          </p>
                          <div className="mt-3 flex items-center justify-between">
                            <span className="text-lg font-black text-blue-600 dark:text-blue-400">
                              {(book.price ?? 0).toLocaleString('vi-VN')}đ
                            </span>
                            <span className="text-xs text-slate-400 dark:text-slate-500">
                              {book.views ?? 0} lượt xem
                            </span>
                          </div>
                        </div>
                      </Link>
                      <div className="px-4 pb-4 flex gap-2 items-center">
                        <Link
                          href={`/books/${book.id}`}
                          className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-bold text-sm text-center hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        >
                          Xem chi tiết
                        </Link>
                        {ownedBookIds.has(book.id) ? (
                          <span className="flex-1 py-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-bold text-sm text-center">
                            Đã mua
                          </span>
                        ) : (
                          <button
                            onClick={(e) => handleAddToCart(book, e.currentTarget)}
                            disabled={addingId === book.id}
                            className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                          >
                            {addingId === book.id ? (
                              'Đang thêm...'
                            ) : (
                              <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                                </svg>
                                Thêm
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {layoutMode === 'list' && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700">
                  {filteredBooks.map((book) => (
                    <div
                      key={book.id}
                      className="flex flex-col sm:flex-row gap-4 p-4 hover:bg-slate-50/60 dark:hover:bg-slate-700/30 transition-colors"
                    >
                      <Link href={`/books/${book.id}`} className="flex-shrink-0">
                        <div className="w-24 h-32 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-700 relative">
                          <BookCover
                            src={coverUrl(book.thumbnail_url)}
                            alt={book.title}
                            className="w-full h-full object-cover"
                            title={book.title}
                          />
                          {ownedBookIds.has(book.id) && (
                            <span className="absolute bottom-1 left-1 right-1 text-center bg-emerald-600/95 text-white text-[9px] font-bold py-0.5 rounded">
                              Đã mua
                            </span>
                          )}
                        </div>
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link href={`/books/${book.id}`}>
                          <h3 className="font-bold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors line-clamp-2">
                            {book.title}
                          </h3>
                        </Link>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">{book.author}</p>
                        {book.description && (
                          <p className="text-sm text-slate-500 dark:text-slate-500 line-clamp-2 mt-2">
                            {book.description}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center gap-4">
                          <span className="text-lg font-black text-blue-600 dark:text-blue-400">
                            {(book.price ?? 0).toLocaleString('vi-VN')}đ
                          </span>
                          {book.category && (
                            <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400">
                              {book.category.name}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex sm:flex-col gap-2 sm:justify-center">
                        <Link
                          href={`/books/${book.id}`}
                          className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-bold text-sm text-center hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        >
                          Xem chi tiết
                        </Link>
                        {ownedBookIds.has(book.id) ? (
                          <span className="py-2.5 px-4 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-bold text-sm text-center">
                            Đã mua
                          </span>
                        ) : (
                          <button
                            onClick={(e) => handleAddToCart(book, e.currentTarget)}
                            disabled={addingId === book.id}
                            className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                          >
                            {addingId === book.id ? 'Đang thêm...' : 'Thêm vào giỏ'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {total > PAGINATION_PAGE_SIZE && (
                <nav className="flex flex-wrap items-center justify-center gap-2 py-6" aria-label="Phân trang">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    « Trước
                  </button>
                  {(() => {
                    const totalPages = Math.ceil(total / PAGINATION_PAGE_SIZE)
                    const pages: (number | 'ellipsis')[] = []
                    if (totalPages <= 7) {
                      for (let i = 1; i <= totalPages; i++) pages.push(i)
                    } else {
                      pages.push(1)
                      if (page > 3) pages.push('ellipsis')
                      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
                        if (!pages.includes(i)) pages.push(i)
                      }
                      if (page < totalPages - 2) pages.push('ellipsis')
                      if (totalPages > 1) pages.push(totalPages)
                    }
                    return pages.map((p, i) =>
                      p === 'ellipsis' ? (
                        <span key={`e-${i}`} className="px-2 text-slate-400 dark:text-slate-500">...</span>
                      ) : (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPage(p)}
                          className={`min-w-[2.5rem] px-3 py-2 rounded-xl font-semibold text-sm transition-colors ${
                            page === p
                              ? 'bg-blue-600 text-white border border-blue-600'
                              : 'border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                          }`}
                        >
                          {p}
                        </button>
                      )
                    )
                  })()}
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(Math.ceil(total / PAGINATION_PAGE_SIZE), p + 1))}
                    disabled={page >= Math.ceil(total / PAGINATION_PAGE_SIZE)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Tiếp »
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        showCheckoutLink
      />

      <FlyToCart
        active={fly.active}
        startRect={fly.startRect}
        endRect={fly.endRect}
        thumbnailUrl={fly.thumbnailUrl}
        onComplete={() => setFly((f) => ({ ...f, active: false }))}
      />

      {toast && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-slate-900 dark:bg-slate-700 text-white font-semibold text-sm shadow-xl animate-toast-in"
          role="status"
        >
          Đã thêm vào giỏ hàng
        </div>
      )}

      <AlertModal
        open={alertModal.open}
        onClose={() => setAlertModal((a) => ({ ...a, open: false }))}
        message={alertModal.message}
        variant={alertModal.variant}
      />
    </DashboardLayout>
  )
}
