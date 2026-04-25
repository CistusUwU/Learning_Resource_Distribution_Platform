'use client'

import { useEffect, useState } from 'react'
import { TextToSpeech } from './tools/TextToSpeech'
import { MindMap } from './tools/MindMap'
import { FlashcardTool } from './tools/FlashcardTool'
import { QuizTool } from './tools/QuizTool'
import { ChatTool } from './tools/ChatTool'

type StudioTool = 'tts' | 'mindmap' | 'flashcard' | 'quiz' | 'chat'

const INITIAL_MOUNTED: Record<StudioTool, boolean> = {
  tts: false,
  mindmap: false,
  flashcard: false,
  quiz: false,
  chat: false,
}

interface StudioPanelProps {
  bookId: number
  sourceText?: string
  collapsed: boolean
  onToggleCollapsed: () => void
  /** Độ rộng panel (px), có thể kéo ranh giới ở trang đọc. */
  widthPx?: number
  /** Badge sẵn sàng cho flashcard / quiz (từ poll cache-status trên trang đọc). */
  cacheStatus?: { flashcard: boolean; quiz: boolean }
}

const NOTE_KEY_PREFIX = 'studio_notes_'

const TOOL_ITEMS: Array<{ id: StudioTool; icon: string; title: string }> = [
  { id: 'tts', icon: '🎧', title: 'Đọc văn bản' },
  { id: 'mindmap', icon: '🧠', title: 'Sơ đồ tư duy' },
  { id: 'flashcard', icon: '🃏', title: 'Thẻ ghi nhớ' },
  { id: 'quiz', icon: '📝', title: 'Tạo đề kiểm tra' },
  { id: 'chat', icon: '💬', title: 'Hỏi đáp AI' },
]

export function StudioPanel({
  bookId,
  sourceText,
  collapsed,
  onToggleCollapsed,
  widthPx = 400,
  cacheStatus,
}: StudioPanelProps) {
  const [activeTool, setActiveTool] = useState<StudioTool | null>(null)
  /** Tool đã từng mở: giữ mount để không mất state (flashcard, quiz, chat…) khi đổi tab. */
  const [mountedTools, setMountedTools] = useState<Record<StudioTool, boolean>>(INITIAL_MOUNTED)
  const [latestOutput, setLatestOutput] = useState('')
  const [noteMessage, setNoteMessage] = useState<string | null>(null)

  useEffect(() => {
    setActiveTool(null)
    setMountedTools({ ...INITIAL_MOUNTED })
  }, [bookId])

  const selectTool = (id: StudioTool) => {
    setActiveTool(id)
    setMountedTools((m) => ({ ...m, [id]: true }))
  }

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

  const panelStyle = collapsed
    ? { width: 0, minWidth: 0, opacity: 0, pointerEvents: 'none' as const }
    : { width: widthPx, minWidth: 280, maxWidth: 640, opacity: 1, pointerEvents: 'auto' as const }

  return (
    <aside
      className="h-full shrink-0 transition-[width,opacity,min-width] duration-200 ease-out overflow-hidden"
      style={panelStyle}
    >
      <div className="h-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-lg shadow-slate-200/60 dark:shadow-none flex flex-col overflow-hidden">
        <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50/80 dark:bg-slate-800/50">
          <h2 className="text-xs font-extrabold tracking-wide text-slate-500 dark:text-slate-400 uppercase">
            Công cụ học
          </h2>
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-sm font-bold"
            title="Thu gọn panel"
          >
            ›
          </button>
        </div>

        <div className="border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <nav className="flex overflow-x-auto no-scrollbar gap-0 px-1" aria-label="Chọn công cụ">
            {TOOL_ITEMS.map((item) => {
              const active = item.id === activeTool
              const showCacheBadge = item.id === 'flashcard' || item.id === 'quiz'
              const ready =
                item.id === 'flashcard' ? cacheStatus?.flashcard : item.id === 'quiz' ? cacheStatus?.quiz : undefined
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTool(item.id)}
                  className={`relative flex-shrink-0 flex flex-col items-center gap-1 min-w-[4.5rem] py-3 px-2 text-[11px] font-semibold border-b-2 transition-colors ${
                    active
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {showCacheBadge && cacheStatus != null && (
                    <span
                      className={`absolute top-1.5 right-1 text-[9px] leading-none px-1 rounded font-bold ${
                        ready ? 'bg-emerald-500 text-white' : 'bg-slate-300 dark:bg-slate-600 text-slate-700 dark:text-slate-200'
                      }`}
                      title={ready ? 'Cache sẵn sàng' : 'Đang chuẩn bị'}
                    >
                      {ready ? '✓' : '…'}
                    </span>
                  )}
                  <span className="text-lg leading-none" aria-hidden>
                    {item.icon}
                  </span>
                  <span className="text-center leading-tight max-w-[5rem]">{item.title}</span>
                </button>
              )
            })}
          </nav>
        </div>

        <div
          className={`flex-1 min-h-0 p-3 bg-slate-50 dark:bg-slate-950/40 scrollbar-thin ${
            activeTool === 'chat' ? 'flex min-h-0 flex-col overflow-hidden' : 'overflow-y-auto'
          }`}
        >
          {!activeTool ? (
            <div className="h-full min-h-[200px] rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-slate-900/50 flex flex-col items-center justify-center text-center p-4">
              <div className="text-2xl mb-2 opacity-80">✨</div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Chọn tab phía trên</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Mindmap, thẻ, quiz, chat…</p>
            </div>
          ) : (
            <>
              {mountedTools.tts && (
                <div className={activeTool === 'tts' ? 'block' : 'hidden'}>
                  <TextToSpeech sourceText={sourceText} onOutput={(text) => setLatestOutput(text)} />
                </div>
              )}
              {mountedTools.mindmap && (
                <div className={activeTool === 'mindmap' ? 'block' : 'hidden'}>
                  <MindMap bookId={bookId} onOutput={(text) => setLatestOutput(text)} />
                </div>
              )}
              {mountedTools.flashcard && (
                <div className={activeTool === 'flashcard' ? 'block' : 'hidden'}>
                  <FlashcardTool bookId={bookId} onOutput={(text) => setLatestOutput(text)} />
                </div>
              )}
              {mountedTools.quiz && (
                <div className={activeTool === 'quiz' ? 'block' : 'hidden'}>
                  <QuizTool bookId={bookId} onOutput={(text) => setLatestOutput(text)} />
                </div>
              )}
              {mountedTools.chat && (
                <div
                  className={
                    activeTool === 'chat'
                      ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
                      : 'hidden'
                  }
                >
                  <ChatTool bookId={bookId} onOutput={(text) => setLatestOutput(text)} />
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-3 py-2.5 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={handleAddNote}
            className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm py-2.5 transition-colors shadow-sm shadow-blue-600/20"
          >
            Thêm ghi chú
          </button>
          {noteMessage && (
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{noteMessage}</p>
          )}
        </div>
      </div>
    </aside>
  )
}
