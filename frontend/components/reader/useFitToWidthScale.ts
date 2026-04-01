'use client'

import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'

const RESIZE_DEBOUNCE_MS = 100

export interface FitToWidthScaleResult {
  scale: number | null
  pageWidth: number | null
  pageHeight: number | null
  containerWidth: number | null
}

/**
 * Fit-to-width scale for Scroll Reading Mode.
 * scale = containerWidth / pageWidth
 *
 * Why fit-to-width (not fit-to-viewport):
 * - In scroll mode, pages stack vertically; height overflow is expected.
 * - Fit-to-viewport would shrink pages to fit one page on screen.
 * - Fit-to-width keeps pages readable; user scrolls naturally.
 */
export function useFitToWidthScale(
  containerRef: React.RefObject<HTMLDivElement | null>,
  pdf: PDFDocumentProxy | null
): FitToWidthScaleResult {
  const [result, setResult] = useState<FitToWidthScaleResult>({
    scale: null,
    pageWidth: null,
    pageHeight: null,
    containerWidth: null,
  })
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    // Content padding (p-10 = 40px each side) is on a child element, so we hardcode it
    const CONTENT_PADDING = 40 * 2 // left + right

    const measure = () => {
      requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect()
        // Subtract content padding that's on a child element
        const w = Math.round(rect.width - CONTENT_PADDING)
        if (w > 0) {
          setResult((prev) =>
            prev?.containerWidth === w ? prev : { ...prev, containerWidth: w }
          )
        }
      })
    }

    const measureWithRetry = () => {
      measure()
      // Retry once after layout settles (avoids "Đang chuẩn bị..." stuck on zero width).
      const retryId = setTimeout(() => {
        const rect = el.getBoundingClientRect()
        const w = Math.round(rect.width - CONTENT_PADDING)
        if (w > 0) {
          setResult((prev) =>
            prev?.containerWidth === w ? prev : { ...prev, containerWidth: w }
          )
        }
      }, 150)
      return retryId
    }

    const onResize = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      timeoutRef.current = setTimeout(measure, RESIZE_DEBOUNCE_MS)
    }

    const observer = new ResizeObserver(onResize)
    observer.observe(el)
    const retryId = measureWithRetry()

    return () => {
      observer.disconnect()
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      clearTimeout(retryId)
    }
  }, [containerRef])

  useEffect(() => {
    if (!pdf || result.containerWidth == null) {
      setResult((r) => ({ ...r, scale: null, pageWidth: null, pageHeight: null }))
      return
    }

    let cancelled = false
    let promise: Promise<PDFPageProxy> | undefined
    try {
      promise = pdf.getPage(1)
    } catch {
      setResult((r) => ({ ...r, scale: null, pageWidth: null, pageHeight: null }))
      return
    }

    promise
      .then((page) => {
        if (cancelled) return
        const vp = page.getViewport({ scale: 1 })
        const scale = result.containerWidth! / vp.width
        setResult((r) => ({ ...r, scale, pageWidth: vp.width, pageHeight: vp.height }))
      })
      .catch(() => {
        if (!cancelled) setResult((r) => ({ ...r, scale: null, pageWidth: null, pageHeight: null }))
      })

    return () => { cancelled = true }
  }, [pdf, result.containerWidth])

  return result
}
