'use client'

import { useMemo } from 'react'

export interface UsePageWindowOptions {
  currentPage: number
  totalPages: number
  windowSize?: number
}

export interface PageWindowResult {
  startPage: number
  endPage: number
}

/**
 * Computes the render window for windowed page rendering.
 *
 * Why windowed rendering is required for performance:
 * - Rendering all pages at once (e.g. 500 pages) causes high memory and slow initial load.
 * - Only pages near the current view are needed; distant pages are off-screen.
 * - We render [currentPage - 10, currentPage + 10] and use spacers for the rest.
 * - Spacers preserve scroll position (same height as real pages) when window changes.
 */
export function usePageWindow({
  currentPage,
  totalPages,
  windowSize = 10,
}: UsePageWindowOptions): PageWindowResult {
  return useMemo(() => {
    const startPage = Math.max(1, currentPage - windowSize)
    const endPage = Math.min(totalPages, currentPage + windowSize)
    return { startPage, endPage }
  }, [currentPage, totalPages, windowSize])
}
