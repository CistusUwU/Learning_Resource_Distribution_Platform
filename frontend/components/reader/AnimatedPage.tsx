'use client'

import { motion } from 'framer-motion'
import { PdfPage } from './PdfPage'

export interface AnimatedPageProps {
  pageNumber: number
  /** Container-based width (book mode). */
  width?: number | null
  /** Scale factor (fullscreen mode). When provided, takes precedence over width. */
  scale?: number | null
  /** Direction of navigation for slide animation. */
  direction?: 'prev' | 'next' | 'none'
}

/**
 * Wraps PdfPage with a subtle fade transition.
 * We intentionally do NOT use 3D page-flip or flipbook effects:
 * - They convert pages to images, breaking text selection
 * - They add visual gimmicks that distract from reading
 * - Text must remain selectable for AI interaction (highlight → send to chat)
 * A simple fade keeps the DOM stable and does not interfere with Selection API.
 */
export function AnimatedPage({ pageNumber, width, scale, direction = 'none' }: AnimatedPageProps) {
  const xOffset = direction === 'prev' ? -12 : direction === 'next' ? 12 : 0

  return (
    <motion.div
      key={pageNumber}
      initial={{ opacity: 0, x: xOffset }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -xOffset }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="flex justify-center"
    >
      <PdfPage pageNumber={pageNumber} width={width} scale={scale} />
    </motion.div>
  )
}
