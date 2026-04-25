'use client'

import { useMemo, useState } from 'react'
import { clearStudioCache, createStudioQuiz, getStudioCacheStatus, type StudioQuizQuestion } from '@/lib/api'

interface QuizToolProps {
  bookId: number
  onOutput?: (text: string) => void
}

type QuizType = 'multiple_choice' | 'essay'

export function QuizTool({ bookId, onOutput }: QuizToolProps) {
  const [count, setCount] = useState(5)
  const [type, setType] = useState<QuizType>('multiple_choice')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [questions, setQuestions] = useState<StudioQuizQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState(false)
  const [preparingHint, setPreparingHint] = useState<string | null>(null)

  const createQuiz = async (clearCacheFirst: boolean) => {
    try {
      setLoading(true)
      setError(null)
      setPreparingHint(null)
      if (!clearCacheFirst) {
        try {
          const st = await getStudioCacheStatus(bookId)
          if (!st.quiz.ready) {
            setPreparingHint('Đang chuẩn bị dữ liệu, vui lòng chờ...')
          }
        } catch {
          // im lặng
        }
      }
      if (clearCacheFirst) {
        await clearStudioCache(bookId)
      }
      const res = await createStudioQuiz(bookId, count, type)
      setQuestions(res.questions)
      setAnswers({})
      setSubmitted(false)
      onOutput?.(`Đề kiểm tra gồm ${res.questions.length} câu.`)
    } catch (e: any) {
      setError(e?.message || 'Không tạo được đề kiểm tra.')
    } finally {
      setPreparingHint(null)
      setLoading(false)
    }
  }

  const score = useMemo(() => {
    if (!submitted || type !== 'multiple_choice') return null
    const correct = questions.filter((q) => answers[q.id] === q.answer).length
    return { correct, total: questions.length }
  }, [submitted, type, questions, answers])

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <select
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          className="rounded-lg border border-slate-700 bg-slate-800 text-slate-100 text-sm px-3 py-2"
        >
          <option value={5}>5 câu</option>
          <option value={10}>10 câu</option>
          <option value={15}>15 câu</option>
        </select>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as QuizType)}
          className="rounded-lg border border-slate-700 bg-slate-800 text-slate-100 text-sm px-3 py-2"
        >
          <option value="multiple_choice">Trắc nghiệm</option>
          <option value="essay">Tự luận</option>
        </select>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => createQuiz(false)}
          disabled={loading}
          className="flex-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold py-2.5"
        >
          {loading ? 'Đang tạo...' : 'Tạo đề'}
        </button>
        <button
          type="button"
          onClick={() => createQuiz(true)}
          disabled={loading}
          className="rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-100 text-sm font-semibold px-4 py-2.5"
          title="Xóa toàn bộ cache Studio (flashcard/quiz/mindmap) của giáo trình này rồi tạo đề mới"
        >
          Tạo đề mới
        </button>
      </div>
      <p className="text-xs text-slate-500">
        &quot;Tạo đề&quot; dùng bản đã lưu trên server (24h). Chọn &quot;Tạo đề mới&quot; nếu cần dữ liệu mới từ Gradio.
      </p>

      {preparingHint && loading && (
        <div className="rounded-xl border border-slate-600 bg-slate-800/80 p-3 text-sm text-slate-200 flex items-center gap-2">
          <span className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-slate-400 border-r-transparent" />
          {preparingHint}
        </div>
      )}

      {error && <div className="rounded-xl border border-rose-800 bg-rose-950/30 p-3 text-sm text-rose-200">{error}</div>}

      {!!questions.length && (
        <div className="space-y-3">
          {questions.map((q, idx) => (
            <div key={q.id} className="rounded-xl border border-slate-700 bg-slate-800 p-3">
              <p className="text-sm text-slate-100 font-semibold">
                {idx + 1}. {q.question}
              </p>
              {q.type === 'multiple_choice' && q.options ? (
                <div className="mt-2 space-y-2">
                  {q.options.map((op) => (
                    <label key={op} className="flex items-start gap-2 text-xs text-slate-300">
                      <input
                        type="radio"
                        name={`quiz-${q.id}`}
                        value={op.slice(0, 1)}
                        checked={answers[q.id] === op.slice(0, 1)}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      />
                      <span>{op}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  <textarea
                    value={answers[q.id] || ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    rows={3}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 text-slate-100 text-sm px-3 py-2"
                    placeholder="Nhập câu trả lời tự luận..."
                  />
                  <details className="text-xs text-slate-300">
                    <summary className="cursor-pointer">Xem đáp án gợi ý</summary>
                    <p className="mt-1">{q.answer}</p>
                    {q.explanation && <p className="mt-1 text-slate-400">{q.explanation}</p>}
                  </details>
                </div>
              )}
            </div>
          ))}

          {type === 'multiple_choice' ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setSubmitted(true)}
                className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold py-2"
              >
                Nộp bài
              </button>
              {score && (
                <p className="text-sm text-emerald-300 font-semibold">
                  Điểm: {score.correct} / {score.total}
                </p>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
