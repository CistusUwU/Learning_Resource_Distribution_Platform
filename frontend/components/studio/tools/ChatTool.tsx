'use client'

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { createStudioChat } from '@/lib/api'

/** Chỉ web: tách các mục 1. 2. 3. dính liền trên một dòng (không đổi prompt Gradio). */
function preformatAssistantReply(raw: string): string {
  return raw.replace(/([^\n])(?:\s+|;|,)+(\d{1,2}\.\s)/g, '$1\n\n$2')
}

function RobotAvatar() {
  return (
    <div
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-blue-600 text-lg leading-none text-white shadow-md shadow-blue-600/25"
      aria-hidden
    >
      🤖
    </div>
  )
}

function AssistantMarkdown({ text }: { text: string }) {
  const formatted = preformatAssistantReply(text)
  return (
    <div className="assistant-md text-slate-700">
      <ReactMarkdown
        components={{
          p: ({ children }) => <p className="mb-2 last:mb-0 whitespace-pre-wrap leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="mb-2 ml-4 list-disc space-y-1.5">{children}</ul>,
          ol: ({ children }) => <ol className="mb-2 ml-4 list-decimal space-y-1.5">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
          em: ({ children }) => <em className="italic text-slate-600">{children}</em>,
          h1: ({ children }) => <p className="mb-1 font-semibold text-slate-900">{children}</p>,
          h2: ({ children }) => <p className="mb-1 font-semibold text-slate-900">{children}</p>,
          h3: ({ children }) => <p className="mb-1 font-semibold text-slate-800">{children}</p>,
        }}
      >
        {formatted}
      </ReactMarkdown>
    </div>
  )
}

interface ChatToolProps {
  bookId: number
  onOutput?: (text: string) => void
}

interface Message {
  role: 'user' | 'assistant'
  content: string
}

const SUGGESTIONS = ['Tóm tắt nội dung chính', 'Giải thích thuật ngữ', 'Cho ví dụ lâm sàng']

function SendIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5" aria-hidden>
      <path d="M3.478 2.404a.75.75 0 00-.926.941l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.404z" />
    </svg>
  )
}

export function ChatTool({ bookId, onOutput }: ChatToolProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, loading, scrollToBottom])

  const sendWithText = async (raw: string) => {
    const message = raw.trim()
    if (!message || loading) return

    const prior = messages
    const nextMessages = [...prior, { role: 'user' as const, content: message }]
    setMessages(nextMessages)
    setInput('')
    setLoading(true)
    setError(null)
    onOutput?.(message)

    try {
      const res = await createStudioChat(bookId, message, prior)
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }])
      onOutput?.(res.reply)
    } catch (err: any) {
      setError(err?.message || 'Không nhận được phản hồi.')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    await sendWithText(input)
  }

  const showWelcome = messages.length === 0 && !loading

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-slate-50 p-6 text-[0.95rem] leading-normal text-slate-600 scrollbar-thin"
      >
        {showWelcome && (
          <div className="flex gap-3">
            <RobotAvatar />
            <div className="max-w-[85%] rounded-tl-none rounded-br-2xl rounded-tr-2xl rounded-bl-2xl border border-slate-100 bg-white px-[18px] py-3.5 text-[0.95rem] leading-relaxed text-slate-700 shadow-sm">
              Chào bạn! Mình có thể hỗ trợ bạn ôn tập theo nội dung giáo trình này. Bạn muốn tìm hiểu khái niệm, cơ chế bệnh sinh hay phần lâm sàng?
            </div>
          </div>
        )}

        {messages.map((msg, idx) =>
          msg.role === 'user' ? (
            <div key={`user-${idx}`} className="flex justify-end">
              <div className="max-w-[80%] rounded-br-none rounded-tl-2xl rounded-tr-2xl rounded-bl-2xl bg-blue-600 px-[18px] py-3 text-[0.95rem] leading-relaxed text-white shadow-md shadow-blue-900/10">
                <span className="whitespace-pre-wrap">{msg.content}</span>
              </div>
            </div>
          ) : (
            <div key={`asst-${idx}`} className="flex gap-3">
              <RobotAvatar />
              <div className="max-w-[80%] rounded-tl-none rounded-br-2xl rounded-tr-2xl rounded-bl-2xl border border-slate-100 bg-white px-[18px] py-3.5 text-[0.95rem] shadow-sm">
                <AssistantMarkdown text={msg.content} />
              </div>
            </div>
          ),
        )}

        {loading && (
          <div className="flex gap-3">
            <RobotAvatar />
            <div className="flex max-w-[80%] items-center gap-1 rounded-tl-none rounded-br-2xl rounded-tr-2xl rounded-bl-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  className="text-lg font-bold leading-none text-slate-400 animate-bounce"
                  style={{ animationDelay: `${delay}ms` }}
                >
                  ·
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-slate-200 bg-white p-5">
        {error && (
          <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{error}</div>
        )}

        <div className="mb-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void sendWithText(q)}
              className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[10px] font-black text-slate-600 shadow-sm transition hover:bg-blue-600 hover:text-white active:scale-95 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="relative">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Hỏi AI về sách..."
            disabled={loading}
            className="w-full rounded-full border border-slate-300 bg-slate-50 py-3.5 pl-5 pr-14 text-[0.95rem] text-slate-800 transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/15 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            title="Gửi"
            className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-blue-600 text-white shadow-md transition hover:scale-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
          >
            <SendIcon />
          </button>
        </form>
      </div>
    </div>
  )
}
