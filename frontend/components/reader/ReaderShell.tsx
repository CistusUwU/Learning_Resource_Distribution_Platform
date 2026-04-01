'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ReaderProvider } from './ReaderContext'
import { usePdfReader, type ReaderState } from './usePdfReader'
import { useReadingMode } from './useReadingMode'
import { useFullscreen } from './useFullscreen'
import { BookReader } from './BookReader'
import { ScrollReader } from './ScrollReader'

export interface ReaderShellProps {
  /** PDF source URL (same-origin or CORS-enabled). */
  src: string
  /** Optional callback for AI integration - receives currentPage and selectedText. */
  onStateChange?: (state: ReaderState) => void
  /** Optional: called when user clicks the help (?) button to show mode explanation. */
  onOpenHelp?: () => void
  /** Additional CSS class for the container. */
  className?: string
}

/** Height of hover zone at top to reveal toolbar when hidden (px) */
const TOOLBAR_HOVER_ZONE = 24

/** Zoom: min 50%, max 300%, step 10% (Cuộn mode toolbar) */
const ZOOM_MIN = 50
const ZOOM_MAX = 300
const ZOOM_STEP = 10

/**
 * Production-grade PDF reader shell.
 * - Scroll mode: vertical page stack, windowed rendering, scroll-based page detection
 * - Book mode: single page at a time with Prev/Next navigation
 * - Fullscreen mode: immersive reading with auto-hiding controls
 * - Text selection captured via Selection API for AI usage
 */
export function ReaderShell({ src, onStateChange, onOpenHelp, className = '' }: ReaderShellProps) {
  const { readingMode, setReadingMode } = useReadingMode('scroll')
  const { isFullscreen, toggleFullscreen, isSupported: fullscreenSupported } = useFullscreen()

  // Auto-hide toolbar state for fullscreen mode
  const [showToolbar, setShowToolbar] = useState(true)
  const [guiHidden, setGuiHidden] = useState(false) // Manual hide for distraction-free reading
  const [zoomLevel, setZoomLevel] = useState(100) // 100 = actual size, normal mode only
  const [fullscreenZoom, setFullscreenZoom] = useState(1) // 1 = fit-to-screen, fullscreen Ctrl+scroll

  // Show/hide toolbar based on hover over GUI area (fullscreen only)
  const handleToolbarMouseEnter = useCallback(() => {
    if (isFullscreen && !guiHidden) setShowToolbar(true)
  }, [isFullscreen, guiHidden])

  const handleToolbarMouseLeave = useCallback(() => {
    if (isFullscreen && !guiHidden) setShowToolbar(false)
  }, [isFullscreen, guiHidden])

  const {
    pdf,
    totalPages,
    currentPage,
    selectedText,
    setCurrentPage,
    goNext,
    goPrev,
    isLoading,
    error,
    containerWidth: pdfContainerWidth,
    containerRef: pdfContainerRef,
    onDocumentLoadSuccess,
    onDocumentLoadError,
  } = usePdfReader({ src, onStateChange, measureContainer: false })

  // Reset state when exiting fullscreen
  useEffect(() => {
    if (isFullscreen) {
      setShowToolbar(true)
    } else {
      setShowToolbar(true)
      setGuiHidden(false)
      setFullscreenZoom(1)
    }
  }, [isFullscreen])

  // Keyboard shortcuts: F fullscreen, ESC exit, H hide GUI, A/D navigate (Sách mode)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return
      }
      if (e.key === 'Escape' && isFullscreen) {
        e.preventDefault()
        toggleFullscreen()
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault()
        toggleFullscreen()
      } else if ((e.key === 'h' || e.key === 'H') && isFullscreen) {
        e.preventDefault()
        setGuiHidden((prev) => {
          const next = !prev
          setShowToolbar(!next)
          return next
        })
      } else if ((e.key === 'r' || e.key === 'R') && isFullscreen) {
        e.preventDefault()
        setFullscreenZoom(1)
      } else if (readingMode === 'book' && totalPages > 0) {
        if (e.key === 'a' || e.key === 'A') {
          e.preventDefault()
          if (currentPage > 1) goPrev()
        } else if (e.key === 'd' || e.key === 'D') {
          e.preventDefault()
          if (currentPage < totalPages) goNext()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [toggleFullscreen, isFullscreen, readingMode, totalPages, currentPage, goPrev, goNext, setFullscreenZoom])

  if (error) {
    return (
      <div className={`flex items-center justify-center min-h-[400px] text-red-600 ${className}`}>
        <p className="font-semibold">{error}</p>
      </div>
    )
  }

  const readerState: ReaderState = { currentPage, selectedText }

  // Fullscreen icon SVGs
  const ExpandIcon = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
    </svg>
  )

  const CollapseIcon = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 9V4.5M9 9H4.5M9 9L3.5 3.5M9 15v4.5M9 15H4.5M9 15l-5.5 5.5M15 9h4.5M15 9V4.5M15 9l5.5-5.5M15 15h4.5M15 15v4.5m0-4.5l5.5 5.5" />
    </svg>
  )

  return (
    <ReaderProvider value={readerState}>
      <div
        className={`flex flex-col ${isFullscreen ? 'fixed inset-0 z-[9999] bg-slate-900' : 'h-full min-h-[600px]'} ${className}`}
        style={isFullscreen ? { width: '100vw', height: '100vh' } : undefined}
      >
        {/* Toolbar: mode toggle + page indicator + fullscreen toggle. Fullscreen: hover zone at top to reveal. */}
        {isFullscreen && !guiHidden && (
          <div
            className="absolute top-0 left-0 right-0 z-50 min-h-[24px]"
            onMouseEnter={handleToolbarMouseEnter}
            onMouseLeave={handleToolbarMouseLeave}
          >
            <div
              className={`
                flex-shrink-0 flex items-center justify-between gap-4 py-3 px-4 
                bg-slate-900/90 backdrop-blur-sm border-b border-slate-700 transition-all duration-300 min-h-[24px]
                ${!showToolbar ? 'opacity-0 -translate-y-full pointer-events-none' : 'opacity-100 translate-y-0'}
              `}
            >
          <div className="flex items-center gap-2">
            {/* Segmented pill: Cuộn | Sách (active = blue, inactive = dark gray) */}
            <div className="flex rounded-full overflow-hidden border border-slate-600 bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setReadingMode('scroll')}
                className={`min-w-[72px] px-4 py-2 text-sm font-semibold transition-colors ${
                  readingMode === 'scroll'
                    ? 'bg-blue-600 text-white'
                    : 'bg-transparent text-slate-300 hover:bg-slate-700'
                }`}
              >
                Cuộn
              </button>
              <button
                type="button"
                onClick={() => setReadingMode('book')}
                className={`min-w-[72px] px-4 py-2 text-sm font-semibold transition-colors ${
                  readingMode === 'book'
                    ? 'bg-blue-600 text-white'
                    : 'bg-transparent text-slate-300 hover:bg-slate-700'
                }`}
              >
                Sách
              </button>
            </div>
            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                title="Hướng dẫn chế độ đọc"
                className="flex-shrink-0 w-9 h-9 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm flex items-center justify-center transition-colors"
              >
                ?
              </button>
            )}
            {/* Zoom controls - normal mode only */}
            {!isFullscreen && (
              <div className="flex items-center gap-1 border border-slate-300 rounded-lg overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP))}
                  disabled={zoomLevel <= ZOOM_MIN}
                  className="px-2 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  title="Thu nhỏ"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                  </svg>
                </button>
                <span className="px-2 py-1 text-sm font-medium text-slate-600 min-w-[3rem] text-center">
                  {zoomLevel}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP))}
                  disabled={zoomLevel >= ZOOM_MAX}
                  className="px-2 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  title="Phóng to"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
            )}
            {readingMode === 'scroll' && (
              <span className={`text-sm font-semibold min-w-[80px] ${isFullscreen ? 'text-slate-300' : 'text-slate-600'}`}>
                {totalPages > 0 ? `${currentPage} / ${totalPages}` : '—'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {readingMode === 'book' && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={currentPage <= 1}
                  className={`px-4 py-2 rounded-lg border font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                    isFullscreen
                      ? 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Trước
                </button>
                <span className={`text-sm font-semibold min-w-[80px] text-center ${isFullscreen ? 'text-slate-300' : 'text-slate-600'}`}>
                  {totalPages > 0 ? `${currentPage} / ${totalPages}` : '—'}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={currentPage >= totalPages && totalPages > 0}
                  className={`px-4 py-2 rounded-lg border font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                    isFullscreen
                      ? 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Sau
                </button>
              </>
            )}

            {/* Hide GUI button (fullscreen only) */}
            {isFullscreen && (
              <button
                type="button"
                onClick={() => {
                  setGuiHidden((prev) => {
                    const next = !prev
                    setShowToolbar(!next)
                    return next
                  })
                }}
                title={guiHidden ? 'Hiện giao diện (H)' : 'Ẩn giao diện (H)'}
                className={`p-2 rounded-lg border transition-colors ${
                  guiHidden
                    ? 'border-slate-500 bg-slate-700 text-slate-300'
                    : 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                </svg>
              </button>
            )}

            {/* Fullscreen toggle button */}
            {fullscreenSupported && (
              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)'}
                className={`p-2 rounded-lg border transition-colors ${
                  isFullscreen
                    ? 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isFullscreen ? <CollapseIcon /> : <ExpandIcon />}
              </button>
            )}
            </div>
          </div>
          </div>
        )}
        {!isFullscreen && (
          <div className="flex-shrink-0 flex items-center justify-between gap-4 py-3 px-4 bg-white border-b border-slate-200">
          <div className="flex items-center gap-2">
            {/* Segmented pill: Cuộn | Sách (light toolbar) */}
            <div className="flex rounded-full overflow-hidden border border-slate-300 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setReadingMode('scroll')}
                className={`min-w-[72px] px-4 py-2 text-sm font-semibold transition-colors ${
                  readingMode === 'scroll'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-transparent text-slate-600 hover:bg-slate-200'
                }`}
              >
                Cuộn
              </button>
              <button
                type="button"
                onClick={() => setReadingMode('book')}
                className={`min-w-[72px] px-4 py-2 text-sm font-semibold transition-colors ${
                  readingMode === 'book'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-transparent text-slate-600 hover:bg-slate-200'
                }`}
              >
                Sách
              </button>
            </div>
            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                title="Hướng dẫn chế độ đọc"
                className="flex-shrink-0 w-9 h-9 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm flex items-center justify-center transition-colors"
              >
                ?
              </button>
            )}
            <div className="flex items-center gap-1 border border-slate-300 rounded-lg overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP))}
                  disabled={zoomLevel <= ZOOM_MIN}
                  className="px-2 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  title="Thu nhỏ"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                  </svg>
                </button>
                <span className="px-2 py-1 text-sm font-medium text-slate-600 min-w-[3rem] text-center">
                  {zoomLevel}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP))}
                  disabled={zoomLevel >= ZOOM_MAX}
                  className="px-2 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  title="Phóng to"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
            {readingMode === 'scroll' && (
              <span className="text-sm font-semibold min-w-[80px] text-slate-600">
                {totalPages > 0 ? `${currentPage} / ${totalPages}` : '—'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {readingMode === 'book' && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={currentPage <= 1}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Trước
                </button>
                <span className="text-sm font-semibold min-w-[80px] text-center text-slate-600">
                  {totalPages > 0 ? `${currentPage} / ${totalPages}` : '—'}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={currentPage >= totalPages && totalPages > 0}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Sau
                </button>
              </>
            )}

            {fullscreenSupported && (
              <button
                type="button"
                onClick={toggleFullscreen}
                title="Toàn màn hình (F)"
                className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <ExpandIcon />
              </button>
            )}
          </div>
        </div>
        )}

        {/* Fullscreen hint - shows when toolbar is visible */}
        {isFullscreen && showToolbar && !guiHidden && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-slate-800/90 backdrop-blur-sm text-slate-300 text-sm font-medium space-x-2">
            <span><kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-xs">ESC</kbd>/<kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-xs">F</kbd> thoát</span>
            <span>·</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-xs">Ctrl</kbd>+<kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-xs">cuộn</kbd> phóng to</span>
            <span>·</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-xs">R</kbd> đặt lại zoom</span>
            <span>·</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-xs">H</kbd> ẩn giao diện</span>
            {readingMode === 'book' && (
              <>
                <span>·</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-xs">A</kbd>/<kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 font-mono text-xs">D</kbd> chuyển trang</span>
              </>
            )}
          </div>
        )}

        {/* Hint when GUI is hidden - how to bring it back */}
        {isFullscreen && guiHidden && (
          <div className="group absolute bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-slate-400/20 text-slate-500 text-sm transition-colors duration-200 hover:bg-slate-800/90 hover:text-slate-300">
            Nhấn <kbd className="px-1.5 py-0.5 rounded bg-slate-300/30 text-slate-500 font-mono text-xs transition-colors duration-200 group-hover:bg-slate-700 group-hover:text-slate-200">H</kbd> để hiện giao diện
          </div>
        )}

        {/* ReaderArea: fills available space */}
        <div 
          className="flex-1 w-full h-full"
        >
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
        </div>
      </div>
    </ReaderProvider>
  )
}
