'use client'

import { useEffect, useRef } from 'react'

const SCROLL_THROTTLE_MS = 80
/** Delay before initial updatePage after layout change (zoom); avoids false reset to page 1 */
const LAYOUT_SETTLE_MS = 120
/** Ignore scroll events for this long after zoom; browser fires scroll during layout with wrong scrollTop */
const ZOOM_SCROLL_COOLDOWN_MS = 500
/** Delay before restoring scroll position after zoom so layout has settled */
const ZOOM_RESTORE_SCROLL_MS = 150

/** Zoom level at which scroll can change page; when zoomed in/out, scroll only pans, page stays fixed */
const DEFAULT_ZOOM = 100

export interface UseScrollPageDetectionOptions {
  scrollContainerRef: React.RefObject<HTMLDivElement | null>
  totalPages: number
  /** Height of each page slot (scaledPageHeight + margin). Used to compute page from scroll position. */
  pageSlotHeight: number
  setCurrentPage: (page: number) => void
  /** Zoom level (100 = default); only at default zoom does scroll change the page */
  zoomLevel?: number
}

/**
 * Detects currentPage from scroll position on PdfScrollContainer.
 *
 * Uses scroll-position math (not DOM) so it works even when viewport is in a spacer:
 * - viewportCenterInContent = scrollTop + containerHeight / 2
 * - currentPage = floor(viewportCenterInContent / pageSlotHeight) + 1, clamped to [1, totalPages]
 *
 * This avoids the chicken-and-egg: when scrolled past page 11, DOM-based detection only sees
 * pages 1-11 and picks 11; scroll-position-based correctly computes page 12+ and expands the window.
 */
export function useScrollPageDetection({
  scrollContainerRef,
  totalPages,
  pageSlotHeight,
  setCurrentPage,
  zoomLevel = DEFAULT_ZOOM,
}: UseScrollPageDetectionOptions) {
  const isPageChangeableFromScroll = zoomLevel === DEFAULT_ZOOM
  const lastPageRef = useRef(1)
  const lastPageSlotHeightRef = useRef<number>(0)
  const zoomCooldownUntilRef = useRef<number>(0)
  const rafRef = useRef<number | null>(null)
  const throttleRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const el = scrollContainerRef.current
    // Skip until we have valid dimensions. When scale isn't ready, pageSlotHeight is only
    // the margin (40px), which produces wildly wrong page numbers (e.g. 78 instead of 1).
    if (!el || totalPages < 1 || pageSlotHeight < 100) return

    // When zoom changes pageSlotHeight, skip initial update and ignore scroll events for a cooldown.
    // Browser fires scroll during layout with wrong scrollTop, causing false reset to page 1.
    const isZoomChange = lastPageSlotHeightRef.current >= 100 && lastPageSlotHeightRef.current !== pageSlotHeight
    lastPageSlotHeightRef.current = pageSlotHeight
    let restoreTimeoutId: ReturnType<typeof setTimeout> | null = null
    if (isZoomChange) {
      zoomCooldownUntilRef.current = Date.now() + ZOOM_SCROLL_COOLDOWN_MS
      // Restore scroll position to keep user on same page; browser may reset scrollTop during zoom layout
      const pageToKeep = lastPageRef.current
      restoreTimeoutId = setTimeout(() => {
        const container = scrollContainerRef.current
        if (!container) return
        const targetScrollTop = Math.max(0, (pageToKeep - 1) * pageSlotHeight)
        const maxScroll = container.scrollHeight - container.clientHeight
        container.scrollTop = Math.min(targetScrollTop, Math.max(0, maxScroll))
      }, ZOOM_RESTORE_SCROLL_MS)
    }

    const updatePage = () => {
      if (!isPageChangeableFromScroll) return
      const scrollTop = el.scrollTop
      // At top = page 1. Don't trust scrollTop<=5 when we're on page 3+ (max zoom scroll can report spurious 0).
      if (scrollTop <= 5) {
        if (lastPageRef.current <= 2) {
          if (lastPageRef.current !== 1) {
            lastPageRef.current = 1
            setCurrentPage(1)
          }
        }
        return
      }
      const containerHeight = el.clientHeight
      const viewportCenterInContent = scrollTop + containerHeight / 2
      // Account for content padding (p-10 = 40px) which is now on a child div
      const contentPadding = 40 // matches p-10 in ScrollReader
      const adjustedPosition = Math.max(0, viewportCenterInContent - contentPadding)
      const pageIndex = Math.floor(adjustedPosition / pageSlotHeight)
      const bestPage = Math.max(1, Math.min(totalPages, pageIndex + 1))

      if (bestPage !== lastPageRef.current) {
        lastPageRef.current = bestPage
        setCurrentPage(bestPage)
      }
    }

    const onScroll = () => {
      if (Date.now() < zoomCooldownUntilRef.current) return
      if (throttleRef.current) return
      throttleRef.current = setTimeout(() => {
        throttleRef.current = null
        if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null
          updatePage()
        })
      }, SCROLL_THROTTLE_MS)
    }

    el.addEventListener('scroll', onScroll, { passive: true })
    // Only run initial update when NOT zooming and at default zoom (scroll can change page)
    let timeoutId: ReturnType<typeof setTimeout> | null = null
    if (!isZoomChange && isPageChangeableFromScroll) {
      timeoutId = setTimeout(updatePage, LAYOUT_SETTLE_MS)
    }

    return () => {
      el.removeEventListener('scroll', onScroll)
      if (throttleRef.current) clearTimeout(throttleRef.current)
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
      if (timeoutId != null) clearTimeout(timeoutId)
      if (restoreTimeoutId != null) clearTimeout(restoreTimeoutId)
    }
  }, [scrollContainerRef, totalPages, pageSlotHeight, setCurrentPage, isPageChangeableFromScroll])
}
