'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  clearStudioCache,
  createStudioFlashcards,
  getStudioCacheStatus,
  getStudioFlashcardsStreamUrl,
  type StudioFlashcard,
  type StudioFlashcardStreamEvent,
} from '@/lib/api'

interface FlashcardToolProps {
  bookId: number
  onOutput?: (text: string) => void
}

export function FlashcardTool({ bookId, onOutput }: FlashcardToolProps) {
  const [cards, setCards] = useState<StudioFlashcard[]>([])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [loading, setLoading] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [streamMessage, setStreamMessage] = useState<string | null>(null)
  const [progress, setProgress] = useState<{ current: number; total?: number }>({ current: 0, total: undefined })
  const [error, setError] = useState<string | null>(null)
  const eventSourceRef = useRef<EventSource | null>(null)
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const navAfterFlipRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** SSE + Gradio có thể >3 phút; nếu không có sự kiện done thì đóng luồng (tránh loading vô hạn). */
  const STALL_MS = 6 * 60 * 1000

  useEffect(() => {
    if (cards.length > 0) {
      onOutput?.(`Thẻ ghi nhớ hiện tại: ${cards[index]?.front || ''}`)
    }
  }, [cards, index, onOutput])

  useEffect(() => {
    return () => {
      if (stallTimerRef.current) clearTimeout(stallTimerRef.current)
      if (navAfterFlipRef.current) clearTimeout(navAfterFlipRef.current)
      eventSourceRef.current?.close()
    }
  }, [])

  const goPrev = () => {
    if (index === 0) return
    if (navAfterFlipRef.current) {
      clearTimeout(navAfterFlipRef.current)
      navAfterFlipRef.current = null
    }
    const nextIdx = index - 1
    if (!flipped) {
      setIndex(nextIdx)
      return
    }
    setFlipped(false)
    navAfterFlipRef.current = setTimeout(() => {
      setIndex(nextIdx)
      navAfterFlipRef.current = null
    }, 200)
  }

  const goNext = () => {
    if (index >= cards.length - 1) return
    if (navAfterFlipRef.current) {
      clearTimeout(navAfterFlipRef.current)
      navAfterFlipRef.current = null
    }
    const nextIdx = index + 1
    if (!flipped) {
      setIndex(nextIdx)
      return
    }
    setFlipped(false)
    navAfterFlipRef.current = setTimeout(() => {
      setIndex(nextIdx)
      navAfterFlipRef.current = null
    }, 200)
  }

  const fallbackCreateCards = async () => {
    const res = await createStudioFlashcards(bookId)
    setCards(res.cards)
    setIndex(0)
    setFlipped(false)
    setProgress({ current: res.cards.length, total: res.cards.length })
  }

  const createCards = async (regenerate = false) => {
    eventSourceRef.current?.close()
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current)
      stallTimerRef.current = null
    }
    if (navAfterFlipRef.current) {
      clearTimeout(navAfterFlipRef.current)
      navAfterFlipRef.current = null
    }
    try {
      setLoading(true)
      setStreaming(true)
      setError(null)
      setStreamMessage('Đang tạo thẻ ghi nhớ...')
      setProgress({ current: 0, total: undefined })
      if (!regenerate) {
        try {
          const st = await getStudioCacheStatus(bookId)
          if (!st.flashcard.ready) {
            setStreamMessage('Đang chuẩn bị dữ liệu, vui lòng chờ...')
          }
        } catch {
          // im lặng
        }
      }
      if (regenerate) {
        await clearStudioCache(bookId)
      }
      setCards([])
      setIndex(0)
      setFlipped(false)

      const streamUrl = getStudioFlashcardsStreamUrl(bookId)
      const es = new EventSource(streamUrl)
      eventSourceRef.current = es

      let gotAnyCard = false
      const clearStall = () => {
        if (stallTimerRef.current) {
          clearTimeout(stallTimerRef.current)
          stallTimerRef.current = null
        }
      }
      stallTimerRef.current = setTimeout(async () => {
        if (eventSourceRef.current !== es) return
        es.close()
        setStreamMessage('Quá lâu không nhận được kết quả — thử tải thẻ qua API…')
        try {
          await fallbackCreateCards()
          setStreamMessage(null)
        } catch (e: any) {
          setError(e?.message || 'Hết thời gian chờ tạo thẻ. Kiểm tra backend / Gradio.')
        } finally {
          setLoading(false)
          setStreaming(false)
          stallTimerRef.current = null
        }
      }, STALL_MS)

      es.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as StudioFlashcardStreamEvent
          if (payload.type === 'status') {
            setStreamMessage(payload.message || 'Đang tạo thẻ ghi nhớ...')
            setProgress((prev) => ({
              current: payload.current ?? prev.current,
              total: payload.total ?? prev.total,
            }))
            return
          }
          if (payload.type === 'card' && payload.data) {
            gotAnyCard = true
            setCards((prev) => [...prev, payload.data!])
            setProgress((prev) => ({
              current: payload.current ?? prev.current + 1,
              total: payload.total ?? prev.total,
            }))
            return
          }
          if (payload.type === 'done') {
            clearStall()
            setLoading(false)
            setStreaming(false)
            setStreamMessage(`Đã tạo xong ${payload.total || 0} thẻ.`)
            setProgress({ current: payload.total || 0, total: payload.total })
            es.close()
            return
          }
          if (payload.type === 'error') {
            throw new Error(payload.message || 'Luồng dữ liệu tạm thời bị lỗi.')
          }
        } catch (e: any) {
          clearStall()
          setError(e?.message || 'Không xử lý được dữ liệu stream.')
          setLoading(false)
          setStreaming(false)
          es.close()
        }
      }

      es.onerror = async () => {
        clearStall()
        es.close()
        if (gotAnyCard) {
          setLoading(false)
          setStreaming(false)
          return
        }
        // EventSource lỗi (thường do auth/network) -> fallback POST cũ.
        try {
          await fallbackCreateCards()
          setStreamMessage(null)
        } catch (e: any) {
          setError(e?.message || 'Không tạo được thẻ ghi nhớ.')
        } finally {
          setLoading(false)
          setStreaming(false)
        }
      }
    } catch (e: any) {
      setError(e?.message || 'Không tạo được thẻ ghi nhớ.')
      setStreaming(false)
    } finally {
      // loading tắt ở done/error của SSE để giữ trạng thái realtime.
    }
  }

  const current = useMemo(() => cards[index], [cards, index])

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => createCards(false)}
          disabled={loading}
          className="flex-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold py-2.5"
        >
          {loading ? 'Đang tạo...' : cards.length ? 'Tải / tạo thẻ' : 'Tạo thẻ ghi nhớ'}
        </button>
        <button
          type="button"
          onClick={() => createCards(true)}
          disabled={loading}
          className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-100 text-sm font-bold px-4"
        >
          Tạo lại
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Lần đầu mở trang sẽ không còn hiện thẻ cũ trong trình duyệt. Nút trái dùng cache server (24h); &quot;Tạo lại&quot; xóa cache rồi gọi AI lại.
      </p>

      {streaming && (
        <div className="rounded-xl border border-blue-800 bg-blue-950/30 p-3 text-sm text-blue-100">
          <div className="flex items-start gap-2">
            {cards.length === 0 && (
              <span
                className="inline-block h-4 w-4 shrink-0 mt-0.5 animate-spin rounded-full border-2 border-blue-300 border-r-transparent"
                aria-hidden
              />
            )}
            <div className="min-w-0 flex-1">
              <div>{streamMessage || 'Đang tạo thẻ ghi nhớ...'}</div>
              <div className="mt-1 text-xs text-blue-200">
                Đang tạo... {progress.current}{progress.total ? `/${progress.total}` : ''} thẻ
              </div>
            </div>
          </div>
        </div>
      )}

      {error && <div className="rounded-xl border border-rose-800 bg-rose-950/30 p-3 text-sm text-rose-200">{error}</div>}

      {loading && cards.length === 0 && (
        <div className="rounded-xl border border-slate-700 bg-slate-800 p-4 min-h-[140px] animate-pulse" />
      )}

      {!cards.length && !loading && (
        <div className="rounded-xl border border-slate-700 bg-slate-800 p-4 text-sm text-slate-300">
          Chưa có thẻ ghi nhớ. Nhấn nút để bắt đầu.
        </div>
      )}

      {!!cards.length && current && (
        <>
          {/* Hiệu ứng lật 3D giống demo5/flashcards.html: perspective + rotateY */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setFlipped((v) => !v)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setFlipped((v) => !v)
              }
            }}
            className="[perspective:1000px] w-full cursor-pointer select-none rounded-[2.5rem] outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 aspect-[4/3.2]"
            aria-label={flipped ? 'Ẩn đáp án' : 'Xem đáp án'}
          >
            <div
              className={`relative h-full w-full transition-transform duration-[600ms] ease-[cubic-bezier(0.4,0,0.2,1)] [transform-style:preserve-3d] ${
                flipped ? '[transform:rotateY(180deg)]' : ''
              }`}
            >
              <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto rounded-[2.5rem] border-4 border-blue-600 bg-white p-4 text-center shadow-[0_10px_25px_-5px_rgba(0,0,0,0.08)] [backface-visibility:hidden] [-webkit-backface-visibility:hidden] no-scrollbar">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Câu hỏi</p>
                <p className="mt-2 text-sm font-bold text-slate-800 leading-relaxed">{current.front}</p>
                <p className="mt-3 text-[10px] font-medium text-slate-400">Chạm để xem đáp án</p>
              </div>
              <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto rounded-[2.5rem] border-4 border-blue-700 bg-blue-600 p-4 text-center text-white shadow-[0_10px_25px_-5px_rgba(0,0,0,0.12)] [transform:rotateY(180deg)] [backface-visibility:hidden] [-webkit-backface-visibility:hidden] no-scrollbar">
                <p className="text-[10px] font-bold uppercase tracking-widest text-blue-100/90">Đáp án</p>
                <p className="mt-2 text-sm font-medium leading-relaxed">{current.back}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                goPrev()
              }}
              disabled={index === 0}
              className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 active:scale-95 disabled:opacity-40 disabled:hover:bg-transparent"
            >
              Trước
            </button>
            <span className="text-xs font-bold text-blue-600 tabular-nums">
              {index + 1} / {cards.length}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                goNext()
              }}
              disabled={index >= cards.length - 1}
              className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 active:scale-95 disabled:opacity-40 disabled:hover:bg-transparent"
            >
              Tiếp
            </button>
          </div>
        </>
      )}
    </div>
  )
}
