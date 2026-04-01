'use client'

import { useEffect, useState } from 'react'

interface FlyToCartProps {
  active: boolean
  startRect: DOMRect | null
  endRect: DOMRect | null
  onComplete: () => void
  /** Optional thumbnail URL for the flying image */
  thumbnailUrl?: string | null
}

export default function FlyToCart({
  active,
  startRect,
  endRect,
  onComplete,
  thumbnailUrl,
}: FlyToCartProps) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!active || !startRect || !endRect) return

    setVisible(true)
    const t = setTimeout(() => {
      setVisible(false)
      onComplete()
    }, 600)

    return () => clearTimeout(t)
  }, [active, startRect, endRect, onComplete])

  if (!visible || !startRect || !endRect) return null

  const startX = startRect.left + startRect.width / 2
  const startY = startRect.top + startRect.height / 2
  const endX = endRect.left + endRect.width / 2
  const endY = endRect.top + endRect.height / 2

  return (
    <div
      className="fixed z-[100] pointer-events-none"
      style={{
        left: startX,
        top: startY,
        transform: 'translate(-50%, -50%)',
        animation: 'fly-to-cart 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards',
        ['--end-x' as string]: `${endX - startX}px`,
        ['--end-y' as string]: `${endY - startY}px`,
      }}
    >
      <div className="w-10 h-10 rounded-lg overflow-hidden bg-white dark:bg-slate-800 shadow-lg border border-slate-200 dark:border-slate-600 flex items-center justify-center">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt=""
            loading="lazy"
            className="w-full h-full object-cover"
          />
        ) : (
          <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        )}
      </div>
    </div>
  )
}
