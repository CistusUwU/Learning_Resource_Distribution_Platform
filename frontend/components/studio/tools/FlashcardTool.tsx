'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  clearStudioCache,
  createStudioFlashcards,
  getStudioFlashcardsStreamUrl,
  type StudioFlashcard,
  type StudioFlashcardStreamEvent,
} from '@/lib/api'

interface FlashcardToolProps {
  bookId: number
  onOutput?: (text: string) => void
}

const KEY_PREFIX = 'studio_flashcards_'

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

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`${KEY_PREFIX}${bookId}`)
      if (raw) {
        const parsed = JSON.parse(raw) as StudioFlashcard[]
        setCards(parsed)
      }
    } catch {}
  }, [bookId])

  useEffect(() => {
    if (cards.length > 0) {
      localStorage.setItem(`${KEY_PREFIX}${bookId}`, JSON.stringify(cards))
    }
  }, [bookId, cards])

  useEffect(() => {
    if (cards.length > 0) {
      onOutput?.(`Thẻ ghi nhớ hiện tại: ${cards[index]?.front || ''}`)
    }
  }, [cards, index, onOutput])

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close()
    }
  }, [])

  const fallbackCreateCards = async () => {
    const res = await createStudioFlashcards(bookId)
    setCards(res.cards)
    setIndex(0)
    setFlipped(false)
    localStorage.setItem(`${KEY_PREFIX}${bookId}`, JSON.stringify(res.cards))
    setProgress({ current: res.cards.length, total: res.cards.length })
  }

  const createCards = async (regenerate = false) => {
    eventSourceRef.current?.close()
    try {
      setLoading(true)
      setStreaming(true)
      setError(null)
      setStreamMessage('Đang tạo thẻ ghi nhớ...')
      setProgress({ current: 0, total: undefined })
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
          setError(e?.message || 'Không xử lý được dữ liệu stream.')
          setLoading(false)
          setStreaming(false)
          es.close()
        }
      }

      es.onerror = async () => {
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
          {loading ? 'Đang tạo...' : cards.length ? 'Tạo từ cache/SSE' : 'Tạo thẻ ghi nhớ'}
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

      {streaming && (
        <div className="rounded-xl border border-blue-800 bg-blue-950/30 p-3 text-sm text-blue-100">
          <div>{streamMessage || 'Đang tạo thẻ ghi nhớ...'}</div>
          <div className="mt-1 text-xs text-blue-200">
            Đang tạo... {progress.current}{progress.total ? `/${progress.total}` : ''} thẻ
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
          <button
            type="button"
            onClick={() => setFlipped((v) => !v)}
            className="w-full text-left rounded-xl border border-slate-700 bg-slate-800 p-4 min-h-[140px]"
          >
            <p className="text-xs uppercase tracking-wide text-slate-400 mb-2">{flipped ? 'Đáp án' : 'Câu hỏi'}</p>
            <p className="text-sm font-semibold text-slate-100 leading-relaxed">{flipped ? current.back : current.front}</p>
          </button>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setIndex((v) => Math.max(v - 1, 0))
                setFlipped(false)
              }}
              disabled={index === 0}
              className="rounded-lg px-3 py-2 border border-slate-700 bg-slate-800 text-slate-200 disabled:opacity-50 text-xs font-semibold"
            >
              Trước
            </button>
            <span className="text-xs text-slate-400">
              {index + 1} / {cards.length}
            </span>
            <button
              type="button"
              onClick={() => {
                setIndex((v) => Math.min(v + 1, cards.length - 1))
                setFlipped(false)
              }}
              disabled={index >= cards.length - 1}
              className="rounded-lg px-3 py-2 border border-slate-700 bg-slate-800 text-slate-200 disabled:opacity-50 text-xs font-semibold"
            >
              Tiếp
            </button>
          </div>
        </>
      )}
    </div>
  )
}
