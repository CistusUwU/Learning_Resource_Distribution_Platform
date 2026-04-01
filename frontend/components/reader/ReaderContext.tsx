'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { ReaderState } from './usePdfReader'

const ReaderContext = createContext<ReaderState | null>(null)

export interface ReaderProviderProps {
  value: ReaderState
  children: ReactNode
}

export function ReaderProvider({ value, children }: ReaderProviderProps) {
  return (
    <ReaderContext.Provider value={value}>
      {children}
    </ReaderContext.Provider>
  )
}

export function useReaderContext(): ReaderState | null {
  return useContext(ReaderContext)
}
