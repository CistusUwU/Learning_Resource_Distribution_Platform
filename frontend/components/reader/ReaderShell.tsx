'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ReaderProvider } from './ReaderContext'
import { usePdfReader, type ReaderState } from './usePdfReader'
import { useReadingMode } from './useReadingMode'
import { useFullscreen } from './useFullscreen'
import { BookReader } from './BookReader'
import { ScrollReader } from './ScrollReader'

export interface ReaderShellProps {
  src: string
  onStateChange?: (state: ReaderState) => void
  onOpenHelp?: () => void
  className?: string
}

const ZOOM_MIN = 50
const ZOOM_MAX = 300
const ZOOM_STEP = 10

/* ─── SVG icons ─────────────────────────────────────────────── */
function IconScroll() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <line x1="8" y1="7" x2="16" y2="7" />
      <line x1="8" y1="11" x2="16" y2="11" />
      <line x1="8" y1="15" x2="16" y2="15" />
    </svg>
  )
}
function IconBook() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  )
}
function IconMinus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" className="w-4 h-4">
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  )
}
function IconPlus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" className="w-4 h-4">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  )
}
function IconExpand() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
    </svg>
  )
}
function IconCollapse() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
    </svg>
  )
}
function IconEye() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}
function IconEyeOff() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  )
}
function IconChevronLeft() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  )
}
function IconChevronRight() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

/* ─── Shared toolbar button ──────────────────────────────────── */
interface FtBtnProps {
  onClick?: () => void
  title?: string
  active?: boolean
  disabled?: boolean
  /** Fullscreen dark mode */
  dark?: boolean
  children: React.ReactNode
}
function FtBtn({ onClick, title, active, disabled, dark, children }: FtBtnProps) {
  const base = 'flex items-center justify-center w-11 h-11 rounded-xl transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 select-none'
  const activeClass = 'bg-blue-600 text-white shadow-md shadow-blue-600/40 scale-105'
  const darkInactive = 'text-slate-300 hover:bg-slate-700 hover:text-white hover:-translate-y-0.5'
  const lightInactive = 'text-slate-500 hover:bg-slate-100 hover:text-blue-600 hover:-translate-y-0.5'
  const disabledClass = 'opacity-40 cursor-not-allowed hover:translate-y-0'
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`${base} ${active ? activeClass : dark ? darkInactive : lightInactive} ${disabled ? disabledClass : ''}`}
    >
      {children}
    </button>
  )
}

/* ─── Divider ────────────────────────────────────────────────── */
function FtDivider({ dark }: { dark?: boolean }) {
  return <div className={`w-px h-6 mx-1 shrink-0 ${dark ? 'bg-slate-600' : 'bg-slate-200'}`} aria-hidden />
}

/* ─── Floating toolbar pill ──────────────────────────────────── */
interface ToolbarProps {
  readingMode: 'scroll' | 'book'
  setReadingMode: (m: 'scroll' | 'book') => void
  zoomLevel: number
  setZoomLevel: (fn: (z: number) => number) => void
  totalPages: number
  currentPage: number
  goPrev: () => void
  goNext: () => void
  fullscreenSupported: boolean
  isFullscreen: boolean
  toggleFullscreen: () => void
  guiHidden: boolean
  setGuiHidden: (fn: (v: boolean) => boolean) => void
  onOpenHelp?: () => void
  dark?: boolean
  /** Thêm class wrapper ngoài pill */
  wrapperClass?: string
}

function FloatingToolbar({
  readingMode, setReadingMode,
  zoomLevel, setZoomLevel,
  totalPages, currentPage,
  goPrev, goNext,
  fullscreenSupported, isFullscreen, toggleFullscreen,
  guiHidden, setGuiHidden,
  onOpenHelp,
  dark = false,
  wrapperClass = '',
}: ToolbarProps) {
  const pill = dark
    ? 'bg-slate-800/90 border border-slate-600/70 shadow-2xl shadow-black/30'
    : 'bg-white/90 border border-slate-200/80 shadow-2xl shadow-slate-400/20'

  return (
    <div className={`absolute bottom-6 left-1/2 -translate-x-1/2 z-50 ${wrapperClass}`}>
      <div className={`flex items-center gap-0.5 px-4 py-2.5 rounded-[50px] backdrop-blur-md ${pill}`}>

        {/* Mode toggle */}
        <FtBtn
          onClick={() => setReadingMode('scroll')}
          title="Chế độ cuộn"
          active={readingMode === 'scroll'}
          dark={dark}
        >
          <IconScroll />
        </FtBtn>
        <FtBtn
          onClick={() => setReadingMode('book')}
          title="Chế độ sách"
          active={readingMode === 'book'}
          dark={dark}
        >
          <IconBook />
        </FtBtn>

        {onOpenHelp && (
          <FtBtn onClick={onOpenHelp} title="Hướng dẫn (?) " dark={dark}>
            <span className="text-sm font-bold">?</span>
          </FtBtn>
        )}

        <FtDivider dark={dark} />

        {/* Zoom controls */}
        <FtBtn
          onClick={() => setZoomLevel((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP))}
          disabled={zoomLevel <= ZOOM_MIN}
          title="Thu nhỏ"
          dark={dark}
        >
          <IconMinus />
        </FtBtn>
        <span
          className={`text-sm font-bold min-w-[50px] text-center tabular-nums ${dark ? 'text-slate-200' : 'text-slate-700'}`}
        >
          {zoomLevel}%
        </span>
        <FtBtn
          onClick={() => setZoomLevel((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP))}
          disabled={zoomLevel >= ZOOM_MAX}
          title="Phóng to"
          dark={dark}
        >
          <IconPlus />
        </FtBtn>

        <FtDivider dark={dark} />

        {/* Page navigation (book mode) or indicator (scroll mode) */}
        {readingMode === 'book' ? (
          <>
            <FtBtn onClick={goPrev} disabled={currentPage <= 1} title="Trang trước (A)" dark={dark}>
              <IconChevronLeft />
            </FtBtn>
            <span className={`text-sm font-bold min-w-[64px] text-center tabular-nums ${dark ? 'text-slate-200' : 'text-slate-700'}`}>
              {totalPages > 0 ? `${currentPage} / ${totalPages}` : '—'}
            </span>
            <FtBtn onClick={goNext} disabled={currentPage >= totalPages && totalPages > 0} title="Trang sau (D)" dark={dark}>
              <IconChevronRight />
            </FtBtn>
          </>
        ) : (
          <span className={`text-sm font-bold min-w-[64px] text-center tabular-nums ${dark ? 'text-slate-200' : 'text-slate-700'}`}>
            {totalPages > 0 ? `${currentPage} / ${totalPages}` : '—'}
          </span>
        )}

        <FtDivider dark={dark} />

        {/* Hide GUI (fullscreen only) */}
        {isFullscreen && (
          <FtBtn
            onClick={() => setGuiHidden((v) => !v)}
            title={guiHidden ? 'Hiện giao diện (H)' : 'Ẩn giao diện (H)'}
            dark={dark}
          >
            {guiHidden ? <IconEye /> : <IconEyeOff />}
          </FtBtn>
        )}

        {/* Fullscreen toggle */}
        {fullscreenSupported && (
          <FtBtn
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)'}
            dark={dark}
          >
            {isFullscreen ? <IconCollapse /> : <IconExpand />}
          </FtBtn>
        )}
      </div>
    </div>
  )
}

/* ─── Main shell ─────────────────────────────────────────────── */
export function ReaderShell({ src, onStateChange, onOpenHelp, className = '' }: ReaderShellProps) {
  const { readingMode, setReadingMode } = useReadingMode('scroll')
  const { isFullscreen, toggleFullscreen, isSupported: fullscreenSupported } = useFullscreen()

  const [showToolbar, setShowToolbar] = useState(true)
  const [guiHidden, setGuiHidden] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(100)
  const [fullscreenZoom, setFullscreenZoom] = useState(1)

  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  /**
   * Hiện toolbar và bắt đầu đếm 3s auto-hide (fullscreen only).
   * Gọi mỗi khi chuột di chuyển trong reader area.
   */
  const revealAndScheduleHide = useCallback(() => {
    if (!isFullscreen || guiHidden) return
    setShowToolbar(true)
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
    hideTimerRef.current = setTimeout(() => setShowToolbar(false), 3000)
  }, [isFullscreen, guiHidden])

  /** Hiện toolbar ngay lập tức và hủy timer (dùng khi hover vào vùng bottom hoặc chính toolbar). */
  const revealAndCancelHide = useCallback(() => {
    if (hideTimerRef.current) { clearTimeout(hideTimerRef.current); hideTimerRef.current = null }
    if (isFullscreen && !guiHidden) setShowToolbar(true)
  }, [isFullscreen, guiHidden])

  useEffect(() => () => { if (hideTimerRef.current) clearTimeout(hideTimerRef.current) }, [])

  const {
    pdf, totalPages, currentPage, selectedText,
    setCurrentPage, goNext, goPrev, isLoading, error,
    containerWidth: pdfContainerWidth,
    containerRef: pdfContainerRef,
    onDocumentLoadSuccess,
    onDocumentLoadError,
  } = usePdfReader({ src, onStateChange, measureContainer: false })

  useEffect(() => {
    if (!isFullscreen) {
      setShowToolbar(true)
      setGuiHidden(false)
      setFullscreenZoom(1)
    }
  }, [isFullscreen])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'Escape' && isFullscreen) { e.preventDefault(); toggleFullscreen() }
      else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); toggleFullscreen() }
      else if ((e.key === 'h' || e.key === 'H') && isFullscreen) {
        e.preventDefault()
        setGuiHidden((prev) => { const next = !prev; setShowToolbar(!next); return next })
      } else if ((e.key === 'r' || e.key === 'R') && isFullscreen) {
        e.preventDefault(); setFullscreenZoom(1)
      } else if (readingMode === 'book' && totalPages > 0) {
        if (e.key === 'a' || e.key === 'A') { e.preventDefault(); if (currentPage > 1) goPrev() }
        else if (e.key === 'd' || e.key === 'D') { e.preventDefault(); if (currentPage < totalPages) goNext() }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [toggleFullscreen, isFullscreen, readingMode, totalPages, currentPage, goPrev, goNext])

  if (error) {
    return (
      <div className={`flex items-center justify-center min-h-[400px] text-red-600 ${className}`}>
        <p className="font-semibold">{error}</p>
      </div>
    )
  }

  const readerState: ReaderState = { currentPage, selectedText }

  const toolbarProps: ToolbarProps = {
    readingMode, setReadingMode,
    zoomLevel, setZoomLevel,
    totalPages, currentPage,
    goPrev, goNext,
    fullscreenSupported, isFullscreen, toggleFullscreen,
    guiHidden, setGuiHidden,
    onOpenHelp,
  }

  return (
    <ReaderProvider value={readerState}>
      <div
        className={`flex flex-col relative h-full ${className}`}
        onMouseMove={isFullscreen && !guiHidden ? revealAndScheduleHide : undefined}
      >
        {/* ReaderArea fills available space */}
        <div className="flex-1 min-h-0 w-full h-full relative">
          {readingMode === 'scroll' ? (
            <ScrollReader
              src={src}
              pdf={pdf}
              totalPages={totalPages}
              currentPage={currentPage}
              isLoading={isLoading}
              onDocumentLoadSuccess={onDocumentLoadSuccess}
              onDocumentLoadError={onDocumentLoadError}
              setCurrentPage={setCurrentPage}
              isFullscreen={isFullscreen}
              zoomLevel={zoomLevel}
              fullscreenZoom={fullscreenZoom}
              onFullscreenZoomChange={setFullscreenZoom}
            />
          ) : (
            <BookReader
              src={src}
              pdf={pdf}
              totalPages={totalPages}
              currentPage={currentPage}
              isLoading={isLoading}
              containerWidth={pdfContainerWidth}
              containerRef={pdfContainerRef}
              onDocumentLoadSuccess={onDocumentLoadSuccess}
              onDocumentLoadError={onDocumentLoadError}
              goNext={goNext}
              goPrev={goPrev}
              isFullscreen={isFullscreen}
              zoomLevel={zoomLevel}
              fullscreenZoom={fullscreenZoom}
              onFullscreenZoomChange={setFullscreenZoom}
            />
          )}

          {/* ─── Floating toolbar (normal mode) ─── */}
          {!isFullscreen && (
            <FloatingToolbar {...toolbarProps} dark={false} />
          )}

          {/* ─── Floating toolbar (fullscreen mode) ─── */}
          {isFullscreen && !guiHidden && (
            <div
              className={`transition-all duration-300 ${showToolbar ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6 pointer-events-none'}`}
              onMouseEnter={revealAndCancelHide}
              onMouseLeave={revealAndScheduleHide}
            >
              <FloatingToolbar {...toolbarProps} dark={true} />
            </div>
          )}

          {/* Hover zone at bottom edge (fullscreen): hiện toolbar và giữ nguyên khi chuột ở đây */}
          {isFullscreen && !guiHidden && (
            <div
              className="absolute bottom-0 left-0 right-0 h-24 z-40"
              onMouseEnter={revealAndCancelHide}
              onMouseLeave={revealAndScheduleHide}
            />
          )}

          {/* Hint when GUI is hidden */}
          {isFullscreen && guiHidden && (
            <div className="group absolute bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-400/20 text-slate-500 text-sm transition-colors duration-200 hover:bg-slate-800/90 hover:text-slate-300 cursor-default select-none">
              Di chuột hoặc nhấn{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-slate-300/30 font-mono text-xs transition-colors duration-200 group-hover:bg-slate-700 group-hover:text-slate-200">
                H
              </kbd>{' '}
              để hiện giao diện
            </div>
          )}

          {/* Shortcut hint bar (fullscreen, toolbar visible) */}
          {isFullscreen && showToolbar && !guiHidden && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-slate-800/80 backdrop-blur-sm text-slate-400 text-[11px] font-medium flex items-center gap-2 pointer-events-none select-none">
              <span><kbd className="px-1 py-0.5 rounded bg-slate-700 text-slate-300 font-mono">F</kbd> toàn màn hình</span>
              <span>·</span>
              <span><kbd className="px-1 py-0.5 rounded bg-slate-700 text-slate-300 font-mono">H</kbd> ẩn UI</span>
              <span>·</span>
              <span><kbd className="px-1 py-0.5 rounded bg-slate-700 text-slate-300 font-mono">R</kbd> đặt lại zoom</span>
              {readingMode === 'book' && (
                <>
                  <span>·</span>
                  <span>
                    <kbd className="px-1 py-0.5 rounded bg-slate-700 text-slate-300 font-mono">A</kbd>
                    {' / '}
                    <kbd className="px-1 py-0.5 rounded bg-slate-700 text-slate-300 font-mono">D</kbd>
                    {' '}chuyển trang
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </ReaderProvider>
  )
}
