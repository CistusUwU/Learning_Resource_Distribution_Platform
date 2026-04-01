'use client'

import { useMemo, useState } from 'react'
import { TextToSpeech } from './tools/TextToSpeech'
import { MindMap } from './tools/MindMap'
import { FlashcardTool } from './tools/FlashcardTool'
import { QuizTool } from './tools/QuizTool'
import { ChatTool } from './tools/ChatTool'

type StudioTool = 'tts' | 'mindmap' | 'flashcard' | 'quiz' | 'chat'

interface StudioPanelProps {
  bookId: number
  sourceText?: string
  collapsed: boolean
  onToggleCollapsed: () => void
}

const NOTE_KEY_PREFIX = 'studio_notes_'

const TOOL_ITEMS: Array<{ id: StudioTool; icon: string; title: string }> = [
  { id: 'tts', icon: '🎧', title: 'Đọc văn bản' },
  { id: 'mindmap', icon: '🧠', title: 'Sơ đồ tư duy' },
  { id: 'flashcard', icon: '🃏', title: 'Thẻ ghi nhớ' },
  { id: 'quiz', icon: '📝', title: 'Tạo đề kiểm tra' },
  { id: 'chat', icon: '💬', title: 'Hỏi đáp AI' },
]

export function StudioPanel({ bookId, sourceText, collapsed, onToggleCollapsed }: StudioPanelProps) {
  const [activeTool, setActiveTool] = useState<StudioTool | null>(null)
  const [latestOutput, setLatestOutput] = useState('')
  const [noteMessage, setNoteMessage] = useState<string | null>(null)

  const outputNode = useMemo(() => {
    if (!activeTool) return null
    if (activeTool === 'tts') return <TextToSpeech sourceText={sourceText} onOutput={(text) => setLatestOutput(text)} />
    if (activeTool === 'mindmap') return <MindMap bookId={bookId} onOutput={(text) => setLatestOutput(text)} />
    if (activeTool === 'flashcard') return <FlashcardTool bookId={bookId} onOutput={(text) => setLatestOutput(text)} />
    if (activeTool === 'quiz') return <QuizTool bookId={bookId} onOutput={(text) => setLatestOutput(text)} />
    return <ChatTool bookId={bookId} onOutput={(text) => setLatestOutput(text)} />
  }, [activeTool, bookId, sourceText])

  const handleAddNote = () => {
    if (!latestOutput.trim()) {
      setNoteMessage('Chưa có nội dung để lưu ghi chú.')
      return
    }

    try {
      const key = `${NOTE_KEY_PREFIX}${bookId}`
      const current = localStorage.getItem(key)
      const notes = current ? (JSON.parse(current) as Array<{ id: string; content: string; createdAt: string }>) : []
      notes.unshift({
        id: `${Date.now()}`,
        content: latestOutput,
        createdAt: new Date().toISOString(),
      })
      localStorage.setItem(key, JSON.stringify(notes))
      setNoteMessage('Đã thêm ghi chú từ kết quả công cụ học.')
    } catch {
      setNoteMessage('Không thể lưu ghi chú trên trình duyệt này.')
    }
  }

  return (
    <aside
      className={`h-full shrink-0 transition-all duration-200 ${collapsed ? 'w-0 opacity-0 pointer-events-none' : 'w-[380px] opacity-100'}`}
    >
      <div className="h-full rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-700 flex items-center justify-between">
          <h2 className="text-sm font-extrabold tracking-wide">Công cụ học</h2>
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="w-8 h-8 rounded-lg border border-slate-600 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            title="Thu gọn công cụ học"
          >
            ❯
          </button>
        </div>

        <div className="p-4 border-b border-slate-700">
          <div className="grid grid-cols-2 gap-3">
            {TOOL_ITEMS.map((item) => {
              const active = item.id === activeTool
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTool(item.id)}
                  className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                    active
                      ? 'border-blue-500 bg-blue-500/20 text-blue-100'
                      : 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  <div className="text-xl leading-none mb-2">{item.icon}</div>
                  <div className="text-xs font-semibold leading-tight">{item.title}</div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4">
          {!activeTool ? (
            <div className="h-full min-h-[220px] rounded-2xl border border-dashed border-slate-700 bg-slate-800/50 flex flex-col items-center justify-center text-center p-5">
              <div className="text-2xl mb-2">✨</div>
              <p className="text-sm font-semibold text-slate-200">Kết quả sẽ hiển thị ở đây.</p>
              <p className="mt-1 text-xs text-slate-400">Chọn một công cụ để bắt đầu.</p>
            </div>
          ) : (
            outputNode
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-700">
          <button
            type="button"
            onClick={handleAddNote}
            className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm py-2.5 transition-colors"
          >
            Thêm ghi chú
          </button>
          {noteMessage && <p className="mt-2 text-xs text-slate-300">{noteMessage}</p>}
        </div>
      </div>
    </aside>
  )
}
