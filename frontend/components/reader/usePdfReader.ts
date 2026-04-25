'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { pdfjs } from 'react-pdf'
import type { PDFDocumentProxy } from 'pdfjs-dist'

// Configure pdfjs worker. Use CDN to avoid Next.js bundling issues with worker files.
// react-pdf bundles pdfjs-dist; we set workerSrc to match the pdfjs version.
if (typeof window !== 'undefined') {
  // Use unpkg to match exact pdfjs-dist version from react-pdf
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`
}

/** Output contract for AI usage: current page and user-selected text. */
export interface ReaderState {
  currentPage: number
  selectedText?: string
}

export interface UsePdfReaderOptions {
  /** PDF source URL (same-origin or CORS-enabled). */
  src: string
  /** Callback when reader state changes (for AI integration). */
  onStateChange?: (state: ReaderState) => void
  /** When true, measure container for width (book mode). When false, skip. */
  measureContainer?: boolean
}

export interface UsePdfReaderReturn {
  /** PDF document proxy once loaded. */
  pdf: PDFDocumentProxy | null
  /** Total number of pages. */
  totalPages: number
  /** Current page number (1-based). */
  currentPage: number
  /** User-selected text on current page. */
  selectedText: string | undefined
  /** Set current page. */
  setCurrentPage: (page: number) => void
  /** Go to next page. */
  goNext: () => void
  /** Go to previous page. */
  goPrev: () => void
  /** Loading state. */
  isLoading: boolean
  /** Error message if load failed. */
  error: string | null
  /** Container width for responsive page sizing. */
  containerWidth: number | null
  /** Ref to attach to container for width measurement. */
  containerRef: React.RefObject<HTMLDivElement | null>
  /** Called when PDF document loads successfully. */
  onDocumentLoadSuccess: (doc: PDFDocumentProxy) => void
  /** Called when PDF document fails to load. */
  onDocumentLoadError: (err: Error) => void
}

export function usePdfReader({
  src,
  onStateChange,
  measureContainer = false,
}: UsePdfReaderOptions): UsePdfReaderReturn {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [totalPages, setTotalPages] = useState(0)
  const [currentPage, setCurrentPageState] = useState(1)
  const [selectedText, setSelectedText] = useState<string | undefined>()
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [containerWidth, setContainerWidth] = useState<number | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  /** Đồng bộ với document hiện tại để cleanup destroy khi đổi src / unmount. */
  const pdfRef = useRef<PDFDocumentProxy | null>(null)

  const setCurrentPage = useCallback((page: number) => {
    setCurrentPageState((prev) => {
      const clamped = totalPages > 0
        ? Math.min(Math.max(1, page), totalPages)
        : Math.max(1, page)
      return clamped
    })
  }, [totalPages])

  const goNext = useCallback(() => {
    setCurrentPageState((p) => (totalPages > 0 ? Math.min(p + 1, totalPages) : p + 1))
  }, [totalPages])

  const goPrev = useCallback(() => {
    setCurrentPageState((p) => Math.max(1, p - 1))
  }, [])

  // Measure container width for responsive page sizing (book mode only)
  useEffect(() => {
    if (!measureContainer) {
      setContainerWidth(null)
      return
    }
    const el = containerRef.current
    if (!el) return

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) {
        const w = entry.contentRect.width
        setContainerWidth(w > 0 ? w : null)
      }
    })
    observer.observe(el)
    setContainerWidth(el.getBoundingClientRect().width)

    return () => observer.disconnect()
  }, [measureContainer])

  // Expose state for AI usage
  useEffect(() => {
    onStateChange?.({
      currentPage,
      selectedText,
    })
  }, [currentPage, selectedText, onStateChange])

  // Capture text selection via browser Selection API (selectionchange event)
  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) {
        setSelectedText(undefined)
        return
      }
      const text = selection.toString().trim()
      setSelectedText(text || undefined)
    }

    document.addEventListener('selectionchange', handleSelectionChange)
    return () => document.removeEventListener('selectionchange', handleSelectionChange)
  }, [])

  // Đổi URL PDF: reset state; instance cũ được destroy ở effect cleanup bên dưới.
  useEffect(() => {
    setPdf(null)
    pdfRef.current = null
    setTotalPages(0)
    setCurrentPageState(1)
    setIsLoading(true)
    setError(null)
  }, [src])

  useEffect(() => {
    return () => {
      const d = pdfRef.current
      pdfRef.current = null
      if (d) {
        void d.destroy().catch(() => {})
      }
    }
  }, [src])

  const onDocumentLoadSuccess = useCallback((doc: PDFDocumentProxy) => {
    pdfRef.current = doc
    setPdf(doc)
    setTotalPages(doc.numPages)
    setCurrentPageState(1)
    setIsLoading(false)
    setError(null)
  }, [])

  const onDocumentLoadError = useCallback((err: Error) => {
    setError(err?.message || 'Failed to load PDF')
    setIsLoading(false)
    pdfRef.current = null
    setPdf(null)
  }, [])

  return {
    pdf,
    totalPages,
    currentPage,
    selectedText,
    setCurrentPage,
    goNext,
    goPrev,
    isLoading,
    error,
    containerWidth,
    containerRef,
    onDocumentLoadSuccess,
    onDocumentLoadError,
  }
}
