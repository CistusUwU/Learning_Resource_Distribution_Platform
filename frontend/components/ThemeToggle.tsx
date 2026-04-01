'use client'

import { useTheme } from '@/lib/ThemeProvider'

interface ThemeToggleProps {
  /** Optional aria-label override (e.g. for staff area in English) */
  ariaLabelLight?: string
  ariaLabelDark?: string
  /** Show text label next to icon (default: true) */
  showLabel?: boolean
}

export default function ThemeToggle({ ariaLabelLight, ariaLabelDark, showLabel = true }: ThemeToggleProps = {}) {
  const { theme, toggleTheme } = useTheme()

  const labelLight = ariaLabelLight ?? 'Chuyển sang chế độ sáng'
  const labelDark = ariaLabelDark ?? 'Chuyển sang chế độ tối'
  const currentModeLabel = theme === 'dark' ? 'Tối' : 'Sáng'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 transition-colors"
      aria-label={theme === 'dark' ? labelLight : labelDark}
      title={theme === 'dark' ? labelLight : labelDark}
    >
      {theme === 'dark' ? (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
          />
        </svg>
      ) : (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
          />
        </svg>
      )}
      {showLabel && (
        <span className="text-sm font-semibold tabular-nums" aria-hidden>
          {currentModeLabel}
        </span>
      )}
    </button>
  )
}
