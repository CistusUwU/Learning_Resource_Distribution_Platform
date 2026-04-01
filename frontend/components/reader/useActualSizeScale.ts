'use client'

import { useEffect, useState } from 'react'
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'

export interface ActualSizeScaleResult {
  scale: number
  pageWidth: number | null
  pageHeight: number | null
}

/**
 * Returns scale 1 (actual PDF size) and page dimensions.
 * PDF pages at scale 1 use their native size in points (72pt = 1 inch).
 */
export function useActualSizeScale(pdf: PDFDocumentProxy | null): ActualSizeScaleResult {
  const [result, setResult] = useState<ActualSizeScaleResult>({
    scale: 1,
    pageWidth: null,
    pageHeight: null,
  })

  useEffect(() => {
    if (!pdf) {
      setResult({ scale: 1, pageWidth: null, pageHeight: null })
      return
    }

    let cancelled = false
    pdf
      .getPage(1)
      .then((page: PDFPageProxy) => {
        if (cancelled) return
        const vp = page.getViewport({ scale: 1 })
        setResult({ scale: 1, pageWidth: vp.width, pageHeight: vp.height })
      })
      .catch(() => {
        if (!cancelled) setResult({ scale: 1, pageWidth: null, pageHeight: null })
      })

    return () => {
      cancelled = true
    }
  }, [pdf])

  return result
}
