'use client'

import { useEffect, useState, useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import ThemeToggle from '@/components/ThemeToggle'
import BookCover from '@/components/BookCover'
import AlertModal from '@/components/AlertModal'
import { getBook, getBooks, getAuthToken, getUserLibrary, type Book } from '@/lib/api'
import { useCart } from '@/lib/cart'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
function coverUrl(path: string | undefined | null): string {
  if (!path || path.startsWith('http')) return path || ''
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`
}

const DETAIL_FIELDS: { label: string; getValue: (b: Book) => string }[] = [
  { label: 'Mã hàng', getValue: (b) => `GT-${b.id}` },
  { label: 'Tên Nhà Cung Cấp', getValue: () => 'MedEd Hub' },
  { label: 'Tác giả', getValue: (b) => b.author || '—' },
  { label: 'NXB', getValue: () => '—' },
  { label: 'Năm XB', getValue: (b) => (b.created_at ? new Date(b.created_at).getFullYear().toString() : '—') },
  { label: 'Phiên bản', getValue: (b) => b.version || 'v1' },
  { label: 'Trọng lượng (gr)', getValue: () => '—' },
  { label: 'Kích Thước Bao Bì', getValue: () => '—' },
  { label: 'Số trang', getValue: (b) => (b.total_pages != null ? String(b.total_pages) : '—') },
  { label: 'Hình thức', getValue: () => 'Bìa mềm (Bản điện tử PDF)' },
]

export default function BookDetailPage() {
  const params = useParams()
  const router = useRouter()
  const bookId = parseInt(params?.id as string, 10)
  const [book, setBook] = useState<Book | null>(null)
  const [relatedBooks, setRelatedBooks] = useState<Book[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isAddingToCart, setIsAddingToCart] = useState(false)
  const [selectedImage, setSelectedImage] = useState(0)
  const [alertModal, setAlertModal] = useState<{ open: boolean; message: string; variant: 'info' | 'success' | 'error' }>({
    open: false,
    message: '',
    variant: 'info',
  })
  const [successRedirect, setSuccessRedirect] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [isOwned, setIsOwned] = useState(false)
  const { count: cartCount } = useCart()

  const thumbnails = useMemo(() => {
    if (!book?.thumbnail_url) return []
    const url = coverUrl(book.thumbnail_url)
    return [url]
  }, [book?.thumbnail_url])

  useEffect(() => {
    const load = async () => {
      if (!bookId || isNaN(bookId)) return
      try {
        setIsLoading(true)
        const bookData = await getBook(bookId)
        setBook(bookData)
        const listRes = await getBooks({
          categoryId: bookData.category?.id,
          limit: 8,
          page: 1,
        })
        const others = (listRes.books || []).filter((b) => b.id !== bookId).slice(0, 6)
        setRelatedBooks(others)
      } catch (e) {
        console.error(e)
      } finally {
        setIsLoading(false)
      }
    }
    load()
  }, [bookId])

  useEffect(() => {
    const token = getAuthToken()
    if (!token || !bookId) return
    getUserLibrary()
      .then((lib) => setIsOwned(lib.some((item) => item.book.id === bookId)))
      .catch(() => setIsOwned(false))
  }, [bookId])

  const handleAddToCart = () => {
    const token = getAuthToken()
    if (!token) {
      router.push('/login')
      return
    }
    if (!book) return
    try {
      setIsAddingToCart(true)
      const cartData = localStorage.getItem('meded_cart')
      const cart = cartData ? JSON.parse(cartData) : []
      const existingIndex = cart.findIndex((item: { id: number }) => item.id === book.id)
      if (existingIndex >= 0) {
        setAlertModal({ open: true, message: 'Bạn chỉ được mua 1 bản sao cho mỗi quyển sách/giáo trình', variant: 'info' })
        setIsAddingToCart(false)
        return
      }
      cart.push(book)
      localStorage.setItem('meded_cart', JSON.stringify(cart))
      setAlertModal({ open: true, message: 'Đã thêm vào giỏ hàng thành công!', variant: 'success' })
      setSuccessRedirect(true)
    } catch (e: unknown) {
      setAlertModal({ open: true, message: (e as Error)?.message || 'Lỗi khi thêm vào giỏ hàng', variant: 'error' })
    } finally {
      setIsAddingToCart(false)
    }
  }

  const handleBuyNow = () => {
    handleAddToCart()
    if (book) setSuccessRedirect(true)
  }

  if (isLoading) {
    return (
      <div className="bg-slate-50 dark:bg-slate-900 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4" />
          <p className="text-slate-600 dark:text-slate-400">Đang tải...</p>
        </div>
      </div>
    )
  }

  if (!book) {
    return (
      <div className="bg-slate-50 dark:bg-slate-900 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-600 dark:text-slate-400 mb-4">Không tìm thấy sách.</p>
          <Link href="/student/store" className="btn-link">Quay lại cửa hàng</Link>
        </div>
      </div>
    )
  }

  const mainImageUrl = thumbnails[selectedImage] || coverUrl(book.thumbnail_url)

  return (
    <div className="bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 min-h-screen">
      {/* Thanh taskbar giống khu vực student */}
      <header className="h-16 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between px-4 lg:px-6 sticky top-0 z-50 shadow-sm">
        <Link href="/" className="flex items-center gap-2 sm:gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg">
          <div className="bg-blue-600 p-1.5 rounded-lg shadow-lg">
            <svg className="text-white w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
          </div>
          <span className="font-bold text-lg sm:text-xl text-slate-900 dark:text-slate-200">MedEd <span className="text-blue-600">Hub</span></span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/cart"
            className="relative p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full text-slate-600 dark:text-slate-400 transition-colors"
            title="Giỏ hàng"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[1.25rem] h-5 flex items-center justify-center px-1">
                {cartCount}
              </span>
            )}
          </Link>
          <Link
            href="/student"
            className="p-2 rounded-full text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            title="Trang chủ"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 lg:px-8 py-6 lg:py-10">
        <nav className="mb-6">
          <Link href="/student/store" className="btn-link inline-flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Quay lại cửa hàng
          </Link>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* LEFT: Ảnh bìa + thumbnails + Yêu thích / Chia sẻ */}
          <div className="lg:col-span-5 space-y-4">
            <div className="aspect-[3/4] max-w-sm mx-auto lg:mx-0 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-700 shadow-xl">
              <BookCover
                src={mainImageUrl}
                alt={book.title}
                className="w-full h-full object-cover"
                title={book.title}
              />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {thumbnails.map((url, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedImage(i)}
                  className={`flex-shrink-0 w-14 h-20 rounded-lg overflow-hidden border-2 transition-all ${
                    selectedImage === i
                      ? 'border-red-500 dark:border-red-400 ring-2 ring-red-500/30'
                      : 'border-slate-200 dark:border-slate-600 hover:border-slate-300 dark:hover:border-slate-500'
                  }`}
                >
                  <BookCover src={url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-6 text-sm">
              <button
                type="button"
                className="flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
                Thêm vào yêu thích
              </button>
              <button
                type="button"
                className="flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && navigator.share) {
                    navigator.share({ title: book.title, url: window.location.href }).catch(() => {})
                  } else {
                    navigator.clipboard?.writeText(window.location.href)
                  }
                }}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                </svg>
                Chia sẻ
              </button>
            </div>
          </div>

          {/* RIGHT: Thông tin sản phẩm (giống ảnh mẫu, không đánh giá, không giảm giá) */}
          <div className="lg:col-span-7 space-y-5">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 leading-tight">
              {book.title}
            </h1>
            <div className="space-y-1 text-sm text-slate-600 dark:text-slate-400">
              <p>Nhà cung cấp: MedEd Hub</p>
              <p>Tác giả: {book.author || '—'}</p>
              <p>Nhà xuất bản: {book.subject?.name || '—'}</p>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-2xl sm:text-3xl font-black text-red-600 dark:text-red-400">
                {(book.price ?? 0).toLocaleString('vi-VN')} ₫
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" aria-hidden />
                <span className="text-slate-700 dark:text-slate-300 font-semibold">Tình trạng: Còn hàng</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Chính sách: Đổi trả 30 ngày, 100% Chính hãng</span>
              </div>
            </div>
            {!isOwned && (
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Số lượng:</span>
                  <div className="flex items-center border border-slate-200 dark:border-slate-600 rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-10 h-10 flex items-center justify-center bg-slate-50 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-600 font-bold"
                    >
                      −
                    </button>
                    <span className="w-12 h-10 flex items-center justify-center border-x border-slate-200 dark:border-slate-600 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      className="w-10 h-10 flex items-center justify-center bg-slate-50 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-600 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-3 items-center">
              {isOwned ? (
                <span className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 border-2 border-emerald-400 dark:border-emerald-600 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
                  Đã sở hữu
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={isAddingToCart}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border-2 border-red-500 dark:border-red-400 bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 font-bold text-sm transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    {isAddingToCart ? 'Đang xử lý...' : 'Thêm Vào Giỏ Hàng'}
                  </button>
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    disabled={isAddingToCart}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-slate-400 text-white font-bold text-sm transition-colors shadow-lg shadow-red-500/20"
                  >
                    Mua Ngay
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Phần dưới: 1 cột thẳng đứng - THÔNG TIN SẢN PHẨM full width */}
        <section className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-700">
          <h2 className="text-base font-extrabold uppercase tracking-wider text-slate-900 dark:text-slate-100 mb-4">
            Thông tin sản phẩm
          </h2>
          <div className="rounded-xl border border-slate-200 dark:border-slate-600 overflow-hidden bg-white dark:bg-slate-800/50">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {DETAIL_FIELDS.map(({ label, getValue }) => (
                  <tr key={label}>
                    <td className="py-3 px-4 font-semibold text-slate-500 dark:text-slate-400 w-48 sm:w-56">{label}</td>
                    <td className="py-3 px-4 text-slate-900 dark:text-slate-100">{getValue(book)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="text-base font-extrabold uppercase tracking-wider text-slate-900 dark:text-slate-100 mb-4">
            Giới thiệu sách
          </h2>
          <p className="text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">
            {book.description || 'Chưa có mô tả.'}
          </p>
        </section>

        {/* Sản phẩm liên quan */}
        {relatedBooks.length > 0 && (
          <section className="mt-16 pt-10 border-t border-slate-200 dark:border-slate-700">
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mb-6">Sản phẩm liên quan</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 overflow-x-auto lg:overflow-visible">
              {relatedBooks.map((b) => (
                <Link
                  key={b.id}
                  href={`/books/${b.id}`}
                  className="group flex flex-col rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 overflow-hidden hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-lg transition-all"
                >
                  <div className="aspect-[3/4] bg-slate-100 dark:bg-slate-700">
                    <BookCover
                      src={coverUrl(b.thumbnail_url)}
                      alt={b.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <div className="p-3 flex-1 min-w-0">
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                      {b.title}
                    </h3>
                    <p className="mt-1 text-sm font-semibold text-red-600 dark:text-red-400">
                      {(b.price ?? 0).toLocaleString('vi-VN')} ₫
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <AlertModal
        open={alertModal.open}
        onClose={() => {
          setAlertModal((a) => ({ ...a, open: false }))
          if (successRedirect) {
            setSuccessRedirect(false)
            router.push('/cart')
          }
        }}
        message={alertModal.message}
        variant={alertModal.variant}
      />
    </div>
  )
}
