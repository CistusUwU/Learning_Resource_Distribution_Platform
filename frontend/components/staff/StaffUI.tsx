'use client'

import { ReactNode, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

export function PageHeader({
  title,
  subtitle,
  right,
}: {
  title: string
  subtitle?: string
  right?: ReactNode
}) {
  return (
    <div className="mb-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">Giảng viên</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">{subtitle}</p>}
        </div>
        {right && <div className="shrink-0">{right}</div>}
      </div>
    </div>
  )
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="mb-6 p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-semibold">
      {message}
    </div>
  )
}

export function DevNotice({ children }: { children: ReactNode }) {
  return (
    <div className="mb-6 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 w-9 h-9 rounded-2xl bg-amber-500/15 dark:bg-amber-500/25 border border-amber-500/25 dark:border-amber-500/30 flex items-center justify-center shrink-0">
          <svg className="w-5 h-5 text-amber-700 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M12 18a6 6 0 100-12 6 6 0 000 12z" />
          </svg>
        </div>
        <div className="flex-1">
          <p className="text-xs font-extrabold text-amber-900 dark:text-amber-300 uppercase tracking-wider">Chỉ dùng trong phát triển</p>
          <div className="mt-1 text-sm font-semibold text-amber-900 dark:text-amber-200 leading-relaxed">{children}</div>
        </div>
      </div>
    </div>
  )
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl shadow-sm ${className ?? ''}`}>
      {children}
    </div>
  )
}

export function CardHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <div className="px-6 pt-6 pb-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between gap-4">
      <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">{title}</h2>
      {right}
    </div>
  )
}

export function CardBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`p-6 ${className ?? ''}`}>{children}</div>
}

export function Pill({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'blue' | 'emerald' | 'amber' | 'red' }) {
  const cls =
    tone === 'blue'
      ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
      : tone === 'emerald'
        ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
        : tone === 'amber'
          ? 'bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
          : tone === 'red'
            ? 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
            : 'bg-slate-50 dark:bg-slate-700/50 border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300'

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase tracking-widest ${cls}`}>
      {children}
    </span>
  )
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  className,
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  className?: string
  type?: 'button' | 'submit' | 'reset'
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 focus:ring-4 focus:ring-blue-300 dark:focus:ring-blue-500/50 text-white text-sm font-extrabold shadow-lg shadow-blue-500/20 transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed ${className || ''}`}
    >
      {children}
    </button>
  )
}

export function SecondaryButton({
  children,
  onClick,
  disabled,
  className,
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-3 rounded-2xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-sm font-extrabold shadow-sm transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed ${className || ''}`}
    >
      {children}
    </button>
  )
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  width = 'max-w-3xl',
}: {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  width?: string
}) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  if (!open || !mounted || typeof document === 'undefined') return null

  const overlay = (
    <div className="fixed inset-0 z-[9999] flex min-h-screen min-w-full items-center justify-center p-4">
      <button
        type="button"
        className="fixed inset-0 min-h-screen w-full bg-slate-900/60 backdrop-blur-md"
        style={{ left: 0, top: 0, right: 0, bottom: 0 }}
        onClick={onClose}
        aria-label="Đóng"
      />
      <div className={`relative z-10 w-full ${width} max-h-[90vh] rounded-3xl bg-white dark:bg-slate-800 shadow-2xl shadow-slate-900/20 border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col`}>
        <div className="flex-shrink-0 p-6 pb-4 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 leading-6">{title}</h3>
              {subtitle && <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-1">{subtitle}</p>}
            </div>
            <button type="button" onClick={onClose} className="p-2 rounded-xl text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors" aria-label="Đóng">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">{children}</div>

        {footer && <div className="flex-shrink-0 px-6 py-5 bg-gradient-to-b from-white dark:from-slate-800 to-slate-50/60 dark:to-slate-800/80 border-t border-slate-100 dark:border-slate-700">{footer}</div>}
      </div>
    </div>
  )

  return createPortal(overlay, document.body)
}


