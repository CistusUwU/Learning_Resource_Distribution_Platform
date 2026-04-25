'use client'

import { useEffect, useRef } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Document } from 'react-pdf'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { AnimatedPage } from './AnimatedPage'
import { useFitToScreenScale } from './useFitToScreenScale'

const FULLSCREEN_ZOOM_MIN = 0.5
const FULLSCREEN_ZOOM_MAX = 3
const FULLSCREEN_ZOOM_STEP = 0.1

export interface BookReaderProps {
  src: string
  /** PDF document proxy (needed for fullscreen scaling) */
  pdf: PDFDocumentProxy | null
  totalPages: number
  currentPage: number
  isLoading: boolean
  containerWidth: number | null
  containerRef: React.RefObject<HTMLDivElement | null>
  onDocumentLoadSuccess: (doc: import('pdfjs-dist').PDFDocumentProxy) => void
  onDocumentLoadError: (err: Error) => void
  goNext: () => void
  goPrev: () => void
  /** Whether in fullscreen mode */
  isFullscreen?: boolean
  /** Zoom 50–300; chế độ Sách (không fullscreen): 100 = cỡ thật theo PDF (điểm) */
  zoomLevel?: number
  /** Fullscreen zoom multiplier (1 = fit-to-screen), Ctrl+scroll */
  fullscreenZoom?: number
  onFullscreenZoomChange?: (zoom: number) => void
}

/**
 * Book Reading Mode: single page at a time with Prev/Next navigation.
 */
export function BookReader({
  src,
  pdf,
  totalPages,
  currentPage,
  isLoading,
  containerWidth,
  containerRef,
  onDocumentLoadSuccess,
  onDocumentLoadError,
  goNext,
  goPrev,
  isFullscreen = false,
  zoomLevel = 100,
  fullscreenZoom = 1,
  onFullscreenZoomChange,
}: BookReaderProps) {
  const prevPageRef = useRef(currentPage)
  const direction = currentPage > prevPageRef.current ? 'next' : currentPage < prevPageRef.current ? 'prev' : 'none'
  prevPageRef.current = currentPage

  const containerRefLocal = useRef<HTMLDivElement | null>(null)
  const zoomAdjustRef = useRef<{ mouseX: number; mouseY: number; scrollLeft: number; scrollTop: number; oldZoom: number; newZoom: number } | null>(null)

  // Fit-to-screen scale for fullscreen mode (uses callback ref pattern)
  const { scale: fitToScreenScale, containerRefCallback } = useFitToScreenScale(
    pdf,
    isFullscreen
  )

  // Ctrl+scroll zoom in fullscreen
  useEffect(() => {
    if (!isFullscreen || !onFullscreenZoomChange) return
    const el = containerRefLocal.current
    if (!el) return

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const mouseX = e.clientX - rect.left
      const mouseY = e.clientY - rect.top
      const delta = e.deltaY > 0 ? -FULLSCREEN_ZOOM_STEP : FULLSCREEN_ZOOM_STEP
      const oldZoom = fullscreenZoom
      const newZoom = Math.max(FULLSCREEN_ZOOM_MIN, Math.min(FULLSCREEN_ZOOM_MAX, oldZoom + delta))
      if (newZoom === oldZoom) return

      zoomAdjustRef.current = {
        mouseX,
        mouseY,
        scrollLeft: el.scrollLeft,
        scrollTop: el.scrollTop,
        oldZoom,
        newZoom,
      }
      onFullscreenZoomChange(newZoom)
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [isFullscreen, onFullscreenZoomChange, fullscreenZoom])

  // Apply scroll adjustment after zoom (cursor-centered)
  useEffect(() => {
    const adj = zoomAdjustRef.current
    zoomAdjustRef.current = null
    if (!adj || !containerRefLocal.current) return

    const el = containerRefLocal.current
    const ratio = adj.newZoom / adj.oldZoom
    // Point under cursor in content coords; after zoom it scales from origin
    const newScrollLeft = (adj.scrollLeft + adj.mouseX) * ratio - adj.mouseX
    const newScrollTop = (adj.scrollTop + adj.mouseY) * ratio - adj.mouseY

    // Wait for React/layout to apply new scale before adjusting scroll
    const apply = () => {
      el.scrollLeft = Math.max(0, newScrollLeft)
      el.scrollTop = Math.max(0, newScrollTop)
    }
    requestAnimationFrame(() => requestAnimationFrame(apply))
  }, [fullscreenZoom])

  const effectiveScale = isFullscreen ? (fitToScreenScale ?? 1) * fullscreenZoom : undefined

  return (
    <div 
      ref={(el) => {
        containerRefLocal.current = el
        containerRefCallback(el)
        if (containerRef && 'current' in containerRef) {
          (containerRef as React.MutableRefObject<HTMLDivElement | null>).current = el
        }
      }}
      className={`${isFullscreen ? 'bg-slate-900 w-full h-full overflow-auto' : 'bg-slate-100 p-6 flex-1 min-h-0 overflow-auto flex justify-center items-center'}`}
    >
        <div
          className={isFullscreen ? 'inline-flex justify-center items-center min-w-full min-h-full' : undefined}
          style={isFullscreen ? { width: 'max-content', height: 'max-content' } : undefined}
        >
        <Document
          file={src}
          onLoadSuccess={onDocumentLoadSuccess as (doc: unknown) => void}
          onLoadError={onDocumentLoadError}
          loading={
            <div className="flex items-center justify-center min-h-[400px]">
              <p className={`font-semibold ${isFullscreen ? 'text-slate-400' : 'text-slate-600'}`}>Đang tải PDF...</p>
            </div>
          }
        >
          {!isLoading && (
            <AnimatePresence mode="wait">
              <AnimatedPage
                key={currentPage}
                pageNumber={currentPage}
                width={undefined}
                scale={isFullscreen ? effectiveScale : zoomLevel / 100}
                direction={direction}
              />
            </AnimatePresence>
          )}
        </Document>
        </div>
    </div>
  )
}
