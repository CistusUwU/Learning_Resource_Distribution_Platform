'use client'

import { Page } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

export interface PdfPageProps {
  pageNumber: number
  /** Container-based width (book mode). */
  width?: number | null
  /** Scale factor (scroll mode). Use scale when rendering multiple pages for consistent sizing. */
  scale?: number | null
}

/**
 * Renders a single PDF page with text layer and annotation layer enabled.
 * Text remains selectable and highlightable for AI interaction.
 * Uses scale (scroll mode) or width (book mode). Never use CSS transform: scale().
 */
export function PdfPage({ pageNumber, width, scale }: PdfPageProps) {
  const effectiveScale = scale != null && scale > 0 ? scale : undefined
  const effectiveWidth = !effectiveScale && width && width > 0 ? width : undefined

  return (
    <Page
      pageNumber={pageNumber}
      width={effectiveWidth}
      scale={effectiveScale}
      renderTextLayer={true}
      renderAnnotationLayer={true}
      className="[&_.react-pdf__Page__textContent]:select-text [&_.react-pdf__Page__textContent]:cursor-text"
    />
  )
}
