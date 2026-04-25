'use client'

import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Document } from 'react-pdf'
import { PdfPage } from './PdfPage'
import { useFitToScreenScale } from './useFitToScreenScale'
import { useFitToWidthScale } from './useFitToWidthScale'
import { useScrollPageDetection } from './useScrollPageDetection'
import { usePageWindow } from './usePageWindow'

const PAGE_MARGIN_BOTTOM = 40
const PAGE_WINDOW_SIZE = 10
const FULLSCREEN_ZOOM_MIN = 0.5
const FULLSCREEN_ZOOM_MAX = 3
/** Zoom change per unit of deltaY; clamped per event to avoid jumpy zoom */
const FULLSCREEN_ZOOM_SENSITIVITY = 0.001
const FULLSCREEN_ZOOM_DELTA_MAX = 0.08

export interface ScrollReaderProps {
  src: string
  pdf: import('pdfjs-dist').PDFDocumentProxy | null
  totalPages: number
  currentPage: number
  isLoading: boolean
  onDocumentLoadSuccess: (doc: import('pdfjs-dist').PDFDocumentProxy) => void
  onDocumentLoadError: (err: Error) => void
  setCurrentPage: (page: number) => void
  /** Whether in fullscreen mode */
  isFullscreen?: boolean
  /** 50–300; 100 = vừa khung ngang (trên nền scale fit-width của vùng cuộn) */
  zoomLevel?: number
  /** Fullscreen zoom multiplier (1 = fit-to-screen), Ctrl+scroll */
  fullscreenZoom?: number
  onFullscreenZoomChange?: (zoom: number) => void
}

const MemoizedPdfPage = memo(PdfPage)

/**
 * Cuộn (Scroll) Reading Mode:
 * - Normal: fit-to-width (100% zoom = full content width), scroll stack, scroll sets current page
 * - Fullscreen: fit-to-screen, one page at a time, wheel switches pages
 */
export function ScrollReader({
  src,
  pdf,
  totalPages,
  currentPage,
  isLoading,
  onDocumentLoadSuccess,
  onDocumentLoadError,
  setCurrentPage,
  isFullscreen = false,
  zoomLevel = 100,
  fullscreenZoom = 1,
  onFullscreenZoomChange,
}: ScrollReaderProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const fullscreenContainerRef = useRef<HTMLDivElement | null>(null)
  const currentPageRef = useRef(currentPage)
  const zoomAdjustRef = useRef<{ mouseX: number; mouseY: number; scrollLeft: number; scrollTop: number; oldZoom: number; newZoom: number } | null>(null)
  currentPageRef.current = currentPage

  // Normal mode: fit page width to scroll area (minus padding), then apply zoom %
  const { scale: fitWidthScale, pageHeight } = useFitToWidthScale(scrollContainerRef, pdf)
  const actualScale =
    fitWidthScale != null && fitWidthScale > 0 && pageHeight != null
      ? fitWidthScale * (zoomLevel / 100)
      : null
  const { startPage, endPage } = usePageWindow({
    currentPage,
    totalPages,
    windowSize: PAGE_WINDOW_SIZE,
  })

  // Fullscreen mode: fit-to-screen
  const { scale: fitToScreenScale, containerRefCallback } = useFitToScreenScale(pdf, isFullscreen)

  const scaledPageHeight = useMemo(
    () => (pageHeight != null && actualScale != null && actualScale > 0 ? pageHeight * actualScale : 0),
    [pageHeight, actualScale]
  )
  const pageSlotHeight = scaledPageHeight + PAGE_MARGIN_BOTTOM

  // Reset scroll to top when PDF loads (normal mode only)
  const lastSrcRef = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (isFullscreen || !pdf || totalPages < 1 || pageSlotHeight < 100) return
    if (lastSrcRef.current === src) return
    lastSrcRef.current = src
    const el = scrollContainerRef.current
    if (el) el.scrollTop = 0
  }, [isFullscreen, pdf, totalPages, src, pageSlotHeight])

  useScrollPageDetection({
    scrollContainerRef,
    totalPages,
    pageSlotHeight,
    setCurrentPage,
    zoomLevel,
  })

  // Fullscreen: Ctrl+wheel zooms; wheel at zoom 1 switches pages, wheel when zoomed scrolls to pan
  useEffect(() => {
    if (!isFullscreen) return
    const el = fullscreenContainerRef.current
    if (!el) return

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault()
        if (!onFullscreenZoomChange) return
        const rect = el.getBoundingClientRect()
        const mouseX = e.clientX - rect.left
        const mouseY = e.clientY - rect.top
        const rawDelta = -e.deltaY * FULLSCREEN_ZOOM_SENSITIVITY
        const delta = Math.sign(rawDelta) * Math.min(Math.abs(rawDelta), FULLSCREEN_ZOOM_DELTA_MAX)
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
      } else {
        // When zoomed in: let native scroll happen (pan around content)
        // When at zoom 1: wheel switches pages
        if (fullscreenZoom > 1.01) {
          // Zoomed in - allow scroll to pan, don't preventDefault
          return
        }
        e.preventDefault()
        if (e.deltaY > 0) {
          setCurrentPage(Math.min(currentPageRef.current + 1, totalPages))
        } else if (e.deltaY < 0) {
          setCurrentPage(Math.max(currentPageRef.current - 1, 1))
        }
      }
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [isFullscreen, totalPages, setCurrentPage, fullscreenZoom, onFullscreenZoomChange])

  // Normal mode: page slots
  const pageSlots = useMemo(() => {
    if (actualScale == null || actualScale <= 0 || pageHeight == null || totalPages < 1 || pageSlotHeight <= 0)
      return null
    const slots: React.ReactNode[] = []
    for (let n = startPage; n <= endPage; n++) {
      const top = (n - 1) * pageSlotHeight
      slots.push(
        <div
          key={n}
          data-page-number={n}
          className="absolute left-1/2 -translate-x-1/2 bg-white shadow-[0_10px_30px_-5px_rgba(0,0,0,0.1)]"
          style={{ top, height: scaledPageHeight }}
        >
          <MemoizedPdfPage pageNumber={n} scale={actualScale} />
        </div>
      )
    }
    return slots
  }, [startPage, endPage, totalPages, actualScale, pageHeight, scaledPageHeight, pageSlotHeight])

  const totalContentHeight = totalPages > 0 && pageSlotHeight > 0 ? totalPages * pageSlotHeight : undefined

  // Fullscreen zoom scroll adjustment
  useEffect(() => {
    if (!isFullscreen) return
    const adj = zoomAdjustRef.current
    zoomAdjustRef.current = null
    if (!adj || !fullscreenContainerRef.current) return

    const el = fullscreenContainerRef.current
    const ratio = adj.newZoom / adj.oldZoom
    const newScrollLeft = (adj.scrollLeft + adj.mouseX) * ratio - adj.mouseX
    const newScrollTop = (adj.scrollTop + adj.mouseY) * ratio - adj.mouseY

    const apply = () => {
      el.scrollLeft = Math.max(0, newScrollLeft)
      el.scrollTop = Math.max(0, newScrollTop)
    }
    requestAnimationFrame(() => requestAnimationFrame(apply))
  }, [isFullscreen, fullscreenZoom])

  const fullscreenEffectiveScale = fitToScreenScale != null && fitToScreenScale > 0
    ? fitToScreenScale * fullscreenZoom
    : null

  // Fullscreen mode: fit-to-screen * zoom, one page, wheel to switch, Ctrl+wheel to zoom
  if (isFullscreen) {
    return (
      <div
        ref={(el) => {
          containerRefCallback(el)
          fullscreenContainerRef.current = el
        }}
        className="flex-1 overflow-auto bg-slate-900"
        style={{ height: '100vh' }}
      >
        <div className="inline-flex justify-center items-center min-w-full min-h-full" style={{ width: 'max-content', height: 'max-content' }}>
        <Document
          file={src}
          onLoadSuccess={onDocumentLoadSuccess as (doc: unknown) => void}
          onLoadError={onDocumentLoadError}
          loading={
            <div className="flex items-center justify-center min-h-[400px]">
              <p className="font-semibold text-slate-400">Đang tải PDF...</p>
            </div>
          }
        >
          {!isLoading && fullscreenEffectiveScale != null && fullscreenEffectiveScale > 0 && (
            <PdfPage pageNumber={currentPage} scale={fullscreenEffectiveScale} />
          )}
          {!isLoading && (fullscreenEffectiveScale == null || fullscreenEffectiveScale <= 0) && (
            <div className="flex items-center justify-center min-h-[200px]">
              <p className="text-sm text-slate-400">Đang chuẩn bị...</p>
            </div>
          )}
        </Document>
        </div>
      </div>
    )
  }

  // Normal mode: fit-to-width, scrollable
  return (
    <div
      ref={scrollContainerRef}
      className="w-full overflow-auto bg-[#f8fafc]"
      style={{ height: 'calc(100vh - 200px)', WebkitOverflowScrolling: 'touch' }}
    >
      <div className="p-10 pb-32">
        <Document
          file={src}
          onLoadSuccess={onDocumentLoadSuccess as (doc: unknown) => void}
          onLoadError={onDocumentLoadError}
          loading={
            <div className="flex items-center justify-center min-h-[400px]">
              <p className="font-semibold text-slate-600">Đang tải PDF...</p>
            </div>
          }
        >
          {!isLoading && actualScale != null && actualScale > 0 && pageSlots && totalContentHeight && (
            <div className="relative w-full" style={{ height: totalContentHeight }}>
              {pageSlots}
            </div>
          )}
          {!isLoading && (actualScale == null || actualScale <= 0) && (
            <div className="flex items-center justify-center min-h-[200px]">
              <p className="text-sm text-slate-600">Đang chuẩn bị...</p>
            </div>
          )}
        </Document>
      </div>
    </div>
  )
}
