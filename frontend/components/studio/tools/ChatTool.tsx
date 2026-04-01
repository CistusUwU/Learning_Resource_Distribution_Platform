'use client'

import { FormEvent, useMemo, useState } from 'react'
import { createStudioChat } from '@/lib/api'

interface ChatToolProps {
  bookId: number
  onOutput?: (text: string) => void
}

interface Message {
  role: 'user' | 'assistant'
  content: string
}

export function ChatTool({ bookId, onOutput }: ChatToolProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canSend = useMemo(() => input.trim().length > 0 && !loading, [input, loading])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const message = input.trim()
    if (!message) return

    const nextMessages = [...messages, { role: 'user' as const, content: message }]
    setMessages(nextMessages)
    setInput('')
    setLoading(true)
    setError(null)
    onOutput?.(message)

    try {
      const res = await createStudioChat(bookId, message, messages)
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }])
      onOutput?.(res.reply)
    } catch (err: any) {
      setError(err?.message || 'Không nhận được phản hồi.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-700 bg-slate-800 p-3 h-[260px] overflow-y-auto space-y-2">
        {!messages.length && <p className="text-xs text-slate-400">Đặt câu hỏi liên quan giáo trình để bắt đầu.</p>}
        {messages.map((msg, idx) => (
          <div
            key={`${msg.role}-${idx}`}
            className={`max-w-[85%] px-3 py-2 rounded-xl text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'ml-auto bg-blue-600 text-white'
                : 'mr-auto bg-slate-700 text-slate-100'
            }`}
          >
            {msg.content}
          </div>
        ))}
        {loading && <p className="text-xs text-slate-400">Đang trả lời...</p>}
      </div>

      {error && <div className="rounded-xl border border-rose-800 bg-rose-950/30 p-3 text-sm text-rose-200">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Nhập câu hỏi..."
          className="w-full rounded-lg border border-slate-700 bg-slate-800 text-slate-100 text-sm px-3 py-2"
        />
        <button
          type="submit"
          disabled={!canSend}
          className="w-full rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold py-2"
        >
          Gửi câu hỏi
        </button>
      </form>
    </div>
  )
}
