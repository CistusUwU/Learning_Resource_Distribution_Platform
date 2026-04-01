'use client'

import { useEffect, useMemo, useState } from 'react'
import { getStudioMindmap, type StudioMindmapResponse } from '@/lib/api'

interface MindMapProps {
  bookId: number
  onOutput?: (text: string) => void
}

export function MindMap({ bookId, onOutput }: MindMapProps) {
  const [data, setData] = useState<StudioMindmapResponse | null>(null)
  const [loading, setLoading] = useState(true)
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

  useEffect(() => {
    if (!data) return
    if (data.html) {
      onOutput?.('Sơ đồ tư duy AI đã tạo từ Gradio.')
      return
    }
    if (data.root && data.nodes) {
      onOutput?.(`Sơ đồ tư duy: ${data.root.label} với ${data.nodes.length} nút.`)
    }
  }, [data, onOutput])

  const view = useMemo(() => {
    if (!data) return null
    if (data.html) {
      return (
        <iframe
          title="Sơ đồ tư duy (xem nhúng)"
          srcDoc={data.html}
          className="h-[480px] w-full rounded-xl border border-emerald-500/40 bg-white"
        />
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
      return { label: 'AI sinh từ Gradio', className: 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40' }
    }
    if (data.source === 'outline') {
      return { label: 'Từ mục lục PDF', className: 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40' }
    }
    if (data.source === 'text_parse') {
      return { label: 'Từ nội dung PDF', className: 'bg-amber-500/20 text-amber-200 border border-amber-500/40' }
    }
    return { label: 'Dữ liệu ước lượng', className: 'bg-slate-700 text-slate-200 border border-slate-600' }
  }, [data])

  const handleDownload = () => {
    if (data?.html) {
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
      {sourceBadge && (
        <div className="flex">
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${sourceBadge.className}`}>
            {sourceBadge.label}
          </span>
        </div>
      )}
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
