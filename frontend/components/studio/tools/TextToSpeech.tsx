'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

interface TextToSpeechProps {
  sourceText?: string
  onOutput?: (text: string) => void
}

type SpeedMode = 'slow' | 'normal' | 'fast'

const SPEED_MAP: Record<SpeedMode, number> = {
  slow: 0.8,
  normal: 1,
  fast: 1.2,
}

export function TextToSpeech({ sourceText, onOutput }: TextToSpeechProps) {
  const [supported, setSupported] = useState(true)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [speed, setSpeed] = useState<SpeedMode>('normal')
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [progress, setProgress] = useState(0)
  const [currentSentence, setCurrentSentence] = useState('')
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fullText = useMemo(() => {
    const selected = sourceText?.trim()
    if (selected) return selected
    if (typeof window === 'undefined') return ''
    const selectedWindowText = window.getSelection?.()?.toString().trim()
    if (selectedWindowText) return selectedWindowText
    const pageTextNodes = Array.from(document.querySelectorAll('.react-pdf__Page__textContent'))
      .slice(0, 4)
      .map((el) => el.textContent || '')
      .join(' ')
      .trim()
    return pageTextNodes
  }, [sourceText])

  const sentences = useMemo(
    () => fullText.split(/[.!?]\s+/).map((s) => s.trim()).filter(Boolean),
    [fullText],
  )

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSupported(false)
      return
    }

    const loadVoices = () => setVoices(window.speechSynthesis.getVoices())
    loadVoices()
    window.speechSynthesis.onvoiceschanged = loadVoices
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel()
        window.speechSynthesis.onvoiceschanged = null
      }
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  useEffect(() => {
    onOutput?.(`Đang dùng công cụ Đọc văn bản. ${status === 'playing' ? 'Đang phát âm thanh.' : 'Sẵn sàng phát.'}`)
  }, [onOutput, status])

  const bestVoice = useMemo(() => {
    if (!voices.length) return null
    return voices.find((voice) => voice.lang.toLowerCase().startsWith('vi')) || voices[0]
  }, [voices])

  const startProgressTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    setProgress(0)
    timerRef.current = setInterval(() => {
      setProgress((prev) => Math.min(95, prev + 2))
    }, 450)
  }

  const handlePlay = () => {
    if (!supported) return
    if (!fullText.trim()) return

    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(fullText)
    utterance.lang = bestVoice?.lang || 'vi-VN'
    if (bestVoice) utterance.voice = bestVoice
    utterance.rate = SPEED_MAP[speed]

    utterance.onstart = () => {
      setStatus('playing')
      setCurrentSentence(sentences[0] || '')
      startProgressTimer()
    }
    utterance.onboundary = (event) => {
      if (event.name !== 'word') return
      const charIndex = event.charIndex || 0
      const part = fullText.slice(0, charIndex)
      const idx = Math.min(sentences.length - 1, part.split(/[.!?]\s+/).length - 1)
      setCurrentSentence(sentences[idx] || '')
    }
    utterance.onend = () => {
      setStatus('idle')
      setProgress(100)
      if (timerRef.current) clearInterval(timerRef.current)
    }
    utterance.onerror = () => {
      setStatus('idle')
      if (timerRef.current) clearInterval(timerRef.current)
    }

    window.speechSynthesis.speak(utterance)
  }

  const handleStop = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    setStatus('idle')
    setProgress(0)
    if (timerRef.current) clearInterval(timerRef.current)
  }

  const handlePauseResume = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    if (status === 'playing') {
      window.speechSynthesis.pause()
      setStatus('paused')
      return
    }
    if (status === 'paused') {
      window.speechSynthesis.resume()
      setStatus('playing')
    }
  }

  if (!supported) {
    return (
      <div className="rounded-xl border border-rose-800 bg-rose-950/30 p-4 text-sm text-rose-200">
        Trình duyệt hiện tại không hỗ trợ Web Speech API.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-700 bg-slate-800 p-4">
        <p className="text-xs text-slate-400 mb-2">Văn bản nguồn</p>
        <p className="text-sm text-slate-200 leading-relaxed line-clamp-5">
          {fullText || 'Chưa lấy được nội dung từ trang đọc. Hãy bôi đen một đoạn văn bản trong PDF rồi thử lại.'}
        </p>
      </div>

      <div>
        <label className="block text-xs text-slate-400 mb-2">Tốc độ đọc</label>
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={() => setSpeed('slow')} className={`rounded-lg py-2 text-xs font-semibold border ${speed === 'slow' ? 'bg-blue-600 border-blue-500 text-white' : 'border-slate-700 bg-slate-800 text-slate-300'}`}>Chậm</button>
          <button type="button" onClick={() => setSpeed('normal')} className={`rounded-lg py-2 text-xs font-semibold border ${speed === 'normal' ? 'bg-blue-600 border-blue-500 text-white' : 'border-slate-700 bg-slate-800 text-slate-300'}`}>Bình thường</button>
          <button type="button" onClick={() => setSpeed('fast')} className={`rounded-lg py-2 text-xs font-semibold border ${speed === 'fast' ? 'bg-blue-600 border-blue-500 text-white' : 'border-slate-700 bg-slate-800 text-slate-300'}`}>Nhanh</button>
        </div>
      </div>

      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full bg-blue-500 transition-all" style={{ width: `${progress}%` }} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={handlePlay} className="rounded-lg bg-emerald-600 hover:bg-emerald-700 py-2 text-xs font-bold text-white">Phát</button>
        <button type="button" onClick={handleStop} className="rounded-lg bg-rose-600 hover:bg-rose-700 py-2 text-xs font-bold text-white">Dừng</button>
        <button type="button" onClick={handlePauseResume} className="rounded-lg bg-amber-600 hover:bg-amber-700 py-2 text-xs font-bold text-white">
          {status === 'paused' ? 'Tiếp tục' : 'Tạm dừng'}
        </button>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-800 p-3">
        <p className="text-xs text-slate-400">Đoạn đang đọc</p>
        <p className="mt-1 text-sm text-slate-200">{currentSentence || 'Chưa bắt đầu phát.'}</p>
      </div>
    </div>
  )
}
