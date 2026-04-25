'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'

const RESIZE_DEBOUNCE_MS = 100

export interface FitToScreenScaleResult {
  /** Scale factor to fit page within viewport */
  scale: number | null
  /** Original page width at scale 1 */
  pageWidth: number | null
  /** Original page height at scale 1 */
  pageHeight: number | null
  /** Callback ref to attach to the container element */
  containerRefCallback: (el: HTMLDivElement | null) => void
}

/**
 * Fit-to-screen scale for fullscreen mode.
 * Calculates scale so that the entire page fits within the container,
 * respecting both width and height constraints.
 * 
 * scale = min(containerWidth / pageWidth, containerHeight / pageHeight)
 * 
 * This ensures the whole page is visible without scrolling.
 */
export function useFitToScreenScale(
  pdf: PDFDocumentProxy | null,
  enabled: boolean = true
): FitToScreenScaleResult {
  const [result, setResult] = useState<FitToScreenScaleResult>({
    scale: null,
    pageWidth: null,
    pageHeight: null,
    containerRefCallback: () => {},
  })
  const [containerSize, setContainerSize] = useState<{ width: number; height: number } | null>(null)
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const observerRef = useRef<ResizeObserver | null>(null)

  // Callback ref to capture the element
  const containerRefCallback = useCallback((el: HTMLDivElement | null) => {
    setElement(el)
  }, [])

  // Measure container dimensions
  useEffect(() => {
    if (!enabled) {
      setContainerSize(null)
      return
    }

    if (!element) return

    const measure = () => {
      const rect = element.getBoundingClientRect()
      // Use full container dimensions for maximum page size
      const w = Math.round(rect.width)
      const h = Math.round(rect.height)
      if (w > 0 && h > 0) {
        setContainerSize((prev) =>
          prev?.width === w && prev?.height === h ? prev : { width: w, height: h }
        )
      }
    }

    const measureWithRetry = () => {
      measure()
      // Retry after layout settles (especially important for fullscreen transition)
      const retryId = setTimeout(measure, 100)
      const retryId2 = setTimeout(measure, 300)
      return [retryId, retryId2]
    }

    const onResize = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      timeoutRef.current = setTimeout(measure, RESIZE_DEBOUNCE_MS)
    }

    // Clean up previous observer
    if (observerRef.current) {
      observerRef.current.disconnect()
    }

    observerRef.current = new ResizeObserver(onResize)
    observerRef.current.observe(element)
    const retryIds = measureWithRetry()

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect()
      }
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      retryIds.forEach(clearTimeout)
    }
  }, [element, enabled])

  // Calculate scale based on page dimensions and container size
  useEffect(() => {
    if (!enabled || !pdf || !containerSize) {
      setResult((prev) => ({ ...prev, scale: null, pageWidth: null, pageHeight: null }))
      return
    }

    let cancelled = false
    let promise: Promise<PDFPageProxy> | undefined

    try {
      promise = pdf.getPage(1)
    } catch {
      setResult((prev) => ({ ...prev, scale: null, pageWidth: null, pageHeight: null }))
      return
    }

    promise
      .then((page) => {
        if (cancelled) return
        const vp = page.getViewport({ scale: 1 })
        
        // Calculate scale to fit entire page on screen
        const scaleX = containerSize.width / vp.width
        const scaleY = containerSize.height / vp.height
        // Use the smaller scale so the entire page fits
        const scale = Math.min(scaleX, scaleY)
        
        setResult((prev) => ({
          ...prev,
          scale,
          pageWidth: vp.width,
          pageHeight: vp.height,
        }))
      })
      .catch((err) => {
        if (cancelled) return
        console.warn('[useFitToScreenScale] getPage failed:', err)
        setResult((prev) => ({ ...prev, scale: null, pageWidth: null, pageHeight: null }))
      })

    return () => {
      cancelled = true
    }
  }, [pdf, containerSize, enabled])

  // Return result with the callback ref
  return { ...result, containerRefCallback }
}
