'use client'

import { useCallback, useState } from 'react'

export interface UseFullscreenOptions {
  /** Callback when fullscreen state changes */
  onFullscreenChange?: (isFullscreen: boolean) => void
}

export interface UseFullscreenReturn {
  /** Whether currently in fullscreen (viewport-filling) mode */
  isFullscreen: boolean
  /** Enter fullscreen mode */
  enterFullscreen: () => void
  /** Exit fullscreen mode */
  exitFullscreen: () => void
  /** Toggle fullscreen mode */
  toggleFullscreen: () => void
  /** Always supported (no browser API required) */
  isSupported: boolean
}

/**
 * Hook to manage "fullscreen" mode - fills the website viewport only.
 * Does NOT use the browser Fullscreen API; reader overlays the page with position:fixed.
 */
export function useFullscreen({ onFullscreenChange }: UseFullscreenOptions = {}): UseFullscreenReturn {
  const [isFullscreen, setIsFullscreen] = useState(false)

  const enterFullscreen = useCallback(() => {
    setIsFullscreen(true)
    onFullscreenChange?.(true)
  }, [onFullscreenChange])

  const exitFullscreen = useCallback(() => {
    setIsFullscreen(false)
    onFullscreenChange?.(false)
  }, [onFullscreenChange])

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev
      onFullscreenChange?.(next)
      return next
    })
  }, [onFullscreenChange])

  return {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
    isSupported: true,
  }
}
