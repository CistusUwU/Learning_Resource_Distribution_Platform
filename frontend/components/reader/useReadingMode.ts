'use client'

import { useCallback, useState } from 'react'

export type ReadingMode = 'scroll' | 'book'

export function useReadingMode(initial: ReadingMode = 'scroll') {
  const [readingMode, setReadingMode] = useState<ReadingMode>(initial)

  const toggleMode = useCallback(() => {
    setReadingMode((m) => (m === 'scroll' ? 'book' : 'scroll'))
  }, [])

  return { readingMode, setReadingMode, toggleMode }
}
