'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export interface UseFullscreenOptions {
  onFullscreenChange?: (isFullscreen: boolean) => void
}

export interface UseFullscreenReturn {
  isFullscreen: boolean
  enterFullscreen: () => void
  exitFullscreen: () => void
  toggleFullscreen: () => void
  isSupported: boolean
}

/**
 * Dùng Fullscreen API của trình duyệt — toàn bộ trang web vào fullscreen thật.
 * Lắng nghe sự kiện `fullscreenchange` để đồng bộ state khi người dùng nhấn Esc.
 */
export function useFullscreen({ onFullscreenChange }: UseFullscreenOptions = {}): UseFullscreenReturn {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const callbackRef = useRef(onFullscreenChange)
  callbackRef.current = onFullscreenChange

  const isSupported =
    typeof document !== 'undefined' &&
    (document.documentElement.requestFullscreen != null ||
      // @ts-expect-error — vendor prefix
      document.documentElement.webkitRequestFullscreen != null)

  useEffect(() => {
    const handler = () => {
      const active =
        document.fullscreenElement != null ||
        // @ts-expect-error — vendor prefix
        document.webkitFullscreenElement != null
      setIsFullscreen(active)
      callbackRef.current?.(active)
    }
    document.addEventListener('fullscreenchange', handler)
    document.addEventListener('webkitfullscreenchange', handler)
    return () => {
      document.removeEventListener('fullscreenchange', handler)
      document.removeEventListener('webkitfullscreenchange', handler)
    }
  }, [])

  const enterFullscreen = useCallback(() => {
    const el = document.documentElement
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {})
    } else {
      // @ts-expect-error — Safari
      el.webkitRequestFullscreen?.()
    }
  }, [])

  const exitFullscreen = useCallback(() => {
    if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {})
    } else {
      // @ts-expect-error — Safari
      document.webkitExitFullscreen?.()
    }
  }, [])

  const toggleFullscreen = useCallback(() => {
    const active =
      document.fullscreenElement != null ||
      // @ts-expect-error — vendor prefix
      document.webkitFullscreenElement != null
    if (active) {
      exitFullscreen()
    } else {
      enterFullscreen()
    }
  }, [enterFullscreen, exitFullscreen])

  return { isFullscreen, enterFullscreen, exitFullscreen, toggleFullscreen, isSupported }
}
