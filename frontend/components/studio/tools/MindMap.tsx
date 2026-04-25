'use client'

import { useEffect, useMemo, useState } from 'react'
import { clearStudioCache, getStudioMindmap, type StudioMindmapResponse } from '@/lib/api'

interface MindMapProps {
  bookId: number
  onOutput?: (text: string) => void
}

export function MindMap({ bookId, onOutput }: MindMapProps) {
  const [data, setData] = useState<StudioMindmapResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await getStudioMindmap(bookId)
        if (!cancelled) setData(res)
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Không tải được sơ đồ tư duy.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [bookId])

  const handleRefreshFromServer = async () => {
    try {
      setRefreshing(true)
      setError(null)
      await clearStudioCache(bookId)
      const res = await getStudioMindmap(bookId)
      setData(res)
    } catch (e: any) {
      setError(e?.message || 'Không làm mới được sơ đồ.')
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    if (!data) return
    if (data.source === 'gradio' && data.html) {
      onOutput?.('Sơ đồ tư duy AI đã tạo từ Gradio.')
      return
    }
    if (data.root && data.nodes) {
      onOutput?.(`Sơ đồ tư duy: ${data.root.label} với ${data.nodes.length} nút.`)
    }
  }, [data, onOutput])

  const view = useMemo(() => {
    if (!data) return null
    if (data.source === 'gradio' && data.html) {
      const html = data.html
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex rounded-full px-3 py-1 text-xs font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-500/40">
              AI sinh từ Gradio
            </span>
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
                const url = URL.createObjectURL(blob)
                window.open(url, '_blank', 'noopener,noreferrer')
                window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
              }}
              className="rounded-lg border border-emerald-600/60 bg-emerald-900/30 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-900/50"
            >
              🔍 Xem toàn màn hình
            </button>
          </div>
          <iframe
            title="Sơ đồ tư duy"
            srcDoc={html}
            // Chỉ allow-scripts: tránh cảnh báo Chrome (scripts + same-origin ≈ có thể thoát sandbox).
            // Markmap tải từ CDN tuyệt đối thường vẫn chạy; nếu thiếu tính năng → "Xem toàn màn hình".
            sandbox="allow-scripts"
            className="w-full h-[500px] rounded-lg border border-emerald-500/40 bg-white"
          />
        </div>
      )
    }
    if (!data.root || !data.nodes) return null
    const rootX = 220
    const rootY = 40
    const stepY = 70
    const childX = 220
    return (
      <svg id="studio-mindmap-svg" viewBox="0 0 440 320" className="w-full rounded-xl border border-slate-700 bg-slate-900">
        <rect x={rootX - 80} y={rootY - 16} width={160} height={32} rx={10} fill="#1d4ed8" />
        <text x={rootX} y={rootY + 6} textAnchor="middle" fill="#e2e8f0" fontSize="12" fontWeight="700">
          {data.root.label}
        </text>
        {data.nodes.map((node, idx) => {
          const y = 95 + idx * stepY
          return (
            <g key={node.id}>
              <line x1={rootX} y1={rootY + 18} x2={childX} y2={y - 22} stroke="#475569" strokeWidth="1.5" />
              <rect x={childX - 120} y={y - 18} width={240} height={34} rx={10} fill="#0f172a" stroke="#334155" />
              <text x={childX} y={y + 4} textAnchor="middle" fill="#cbd5e1" fontSize="12">
                {node.label}
              </text>
            </g>
          )
        })}
      </svg>
    )
  }, [data])

  const sourceBadge = useMemo(() => {
    if (!data) return null
    if (data.source === 'gradio' && data.html) {
      return null
    }
    return { label: 'Dữ liệu ước lượng', className: 'bg-slate-600/80 text-slate-200 border border-slate-500/60' }
  }, [data])

  const handleDownload = () => {
    if (data?.source === 'gradio' && data.html) {
      const blob = new Blob([data.html], { type: 'text/html;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `mindmap-book-${bookId}.html`
      a.click()
      URL.revokeObjectURL(url)
      return
    }
    const svg = document.getElementById('studio-mindmap-svg') as SVGElement | null
    if (!svg) return
    const serializer = new XMLSerializer()
    const source = serializer.serializeToString(svg)
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mindmap-book-${bookId}.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="space-y-2">
        <div className="h-6 w-40 rounded bg-slate-700 animate-pulse" />
        <div className="h-52 rounded-xl bg-slate-800 animate-pulse" />
      </div>
    )
  }
  if (error) {
    return <div className="rounded-xl border border-rose-800 bg-rose-950/30 p-4 text-sm text-rose-200">{error}</div>
  }
  if (!data) return null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {sourceBadge && (
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${sourceBadge.className}`}>
            {sourceBadge.label}
          </span>
        )}
        <button
          type="button"
          onClick={handleRefreshFromServer}
          disabled={loading || refreshing}
          className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
          title="Xóa toàn bộ cache Studio (flashcard/quiz/mindmap) của giáo trình này rồi tải mindmap mới"
        >
          {refreshing ? 'Đang làm mới...' : 'Làm mới từ server'}
        </button>
      </div>
      {view}
      <button
        type="button"
        onClick={handleDownload}
        className="w-full rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold py-2"
      >
        {data.html ? 'Tải xuống tệp HTML' : 'Tải xuống ảnh SVG'}
      </button>
    </div>
  )
}
