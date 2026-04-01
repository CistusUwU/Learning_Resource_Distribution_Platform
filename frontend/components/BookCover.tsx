'use client'

import { useState } from 'react'

interface BookCoverProps {
  src?: string | null
  alt: string
  className?: string
  title?: string
}

export default function BookCover({ src, alt, className = '', title }: BookCoverProps) {
  const [imageError, setImageError] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)

  const hasValidImage = src && src.trim() !== '' && !imageError

  return (
    <div className={`relative ${className}`}>
      {hasValidImage ? (
        <>
          <img
            src={src}
            alt={alt}
            loading="lazy"
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            onLoad={() => setImageLoaded(true)}
            onError={() => {
              setImageError(true)
              setImageLoaded(false)
            }}
          />
          {!imageLoaded && (
            <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50 dark:from-slate-700 dark:via-slate-800 dark:to-slate-800 flex flex-col items-center justify-center p-4">
              <svg
                className="w-1/3 h-1/3 text-slate-300 dark:text-slate-500 animate-pulse"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 6.253v13m0-13C10.832 5.477 9.206 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.794 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.794 5 16.5 5c1.706 0 3.332.477 4.5 1.253v13C19.832 18.477 18.206 18 16.5 18s-3.332.477-4.5 1.253"
                />
              </svg>
            </div>
          )}
        </>
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50 dark:from-slate-700 dark:via-slate-800 dark:to-slate-800 flex flex-col items-center justify-center p-4">
          <svg
            className="w-1/3 h-1/3 text-slate-300 dark:text-slate-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 6.253v13m0-13C10.832 5.477 9.206 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.794 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.794 5 16.5 5c1.706 0 3.332.477 4.5 1.253v13C19.832 18.477 18.206 18 16.5 18s-3.332.477-4.5 1.253"
            />
          </svg>
          {title && (
            <p className="text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-wider mt-2 text-center line-clamp-2">
              {title}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
