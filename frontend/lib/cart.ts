'use client'

import { useState, useEffect, useCallback } from 'react'
import type { Book } from './api'

const CART_KEY = 'meded_cart'

export function getCartFromStorage(): Book[] {
  if (typeof window === 'undefined') return []
  try {
    const data = localStorage.getItem(CART_KEY)
    return data ? JSON.parse(data) : []
  } catch {
    return []
  }
}

export function saveCartToStorage(items: Book[]) {
  if (typeof window === 'undefined') return
  localStorage.setItem(CART_KEY, JSON.stringify(items))
}

export function useCart() {
  const [items, setItems] = useState<Book[]>([])
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    setItems(getCartFromStorage())
  }, [])

  const refresh = useCallback(() => {
    setItems(getCartFromStorage())
  }, [])

  const addItem = useCallback((book: Book) => {
    const current = getCartFromStorage()
    if (current.some((c) => c.id === book.id)) return false
    const next = [...current, book]
    saveCartToStorage(next)
    setItems(next)
    return true
  }, [])

  const removeItem = useCallback((index: number) => {
    const current = getCartFromStorage()
    const next = current.filter((_, i) => i !== index)
    saveCartToStorage(next)
    setItems(next)
  }, [])

  const clear = useCallback(() => {
    saveCartToStorage([])
    setItems([])
  }, [])

  const total = items.reduce((sum, c) => sum + (c.price ?? 0), 0)

  return {
    items: mounted ? items : [],
    count: items.length,
    total,
    addItem,
    removeItem,
    clear,
    refresh,
    mounted,
  }
}
