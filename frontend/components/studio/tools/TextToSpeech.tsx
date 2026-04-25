'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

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

/** Lớp text layer react-pdf 7–9. */
const PDF_TEXT_SELECTORS = ['.react-pdf__Page__textContent', '.textLayer'] as const

/**
 * Kiểm tra một chuỗi có phải ký tự chữ đơn (letter, không phải số/dấu câu) không.
 * Bao gồm toàn bộ bảng chữ cái tiếng Việt precomposed.
 */
function isSingleLetter(s: string): boolean {
  if (s.length !== 1) return false
  // Loại trừ chữ số, khoảng trắng, dấu câu, ký tự đặc biệt
  return !/[\d\s.,!?;:'"()\[\]{}<>+\-=/*@#$%^&|\\~`_]/.test(s)
}

/**
 * Gộp chuỗi ký tự đơn liên tiếp bị tách do PDF glyph-level encoding.
 *
 * Vấn đề: một số PDF (đặc biệt PDF tiếng Việt cũ) lưu mỗi ký tự như một text-run riêng
 * với khoảng cách word-space thực sự giữa chúng → "n ă m" thay vì "năm", "Đ Ế N" thay vì "ĐẾN".
 * Không thể fix bằng threshold gap vì khoảng cách thực sự = word-space trong PDF.
 *
 * Giải pháp: sau khi trích text, tìm chuỗi ≥2 ký tự chữ đơn liên tiếp và gộp lại.
 * Ví dụ: "n ă m" (3 ký tự đơn) → "năm", "Đ Ế N" → "ĐẾN".
 * Giữ nguyên: "ở Hà Nội" ("Hà"/"Nội" dài hơn 1 ký tự nên không trigger).
 */
function mergeGlyphSplits(text: string): string {
  const tokens = text.split(' ')
  const out: string[] = []
  let i = 0
  while (i < tokens.length) {
    if (isSingleLetter(tokens[i])) {
      // Đếm bao nhiêu ký tự chữ đơn liên tiếp
      let j = i + 1
      while (j < tokens.length && isSingleLetter(tokens[j])) j++
      if (j - i >= 2) {
        // ≥2 ký tự đơn liên tiếp → gộp thành một từ
        out.push(tokens.slice(i, j).join(''))
        i = j
        continue
      }
    }
    out.push(tokens[i])
    i++
  }
  return out.join(' ')
}

/**
 * Làm sạch text thô từ PDF:
 * 1. NFC — ghép ký tự tổ hợp tiếng Việt (NFD → NFC).
 * 2. Gạch nối cuối dòng PDF → nối thẳng.
 * 3. Line-wrap PDF → dấu cách.
 * 4. Chuẩn hóa khoảng trắng thừa.
 * 5. mergeGlyphSplits — gộp ký tự đơn bị tách bởi PDF encoding.
 */
function cleanPdfText(raw: string): string {
  let t = raw.normalize('NFC')
  t = t.replace(/-[ \t]*\n[ \t]*/g, '-')
  t = t.replace(/([^\s\n])[ \t]*\n[ \t]*([^\s\n])/g, '$1 $2')
  t = t.replace(/\n+/g, ' ')
  t = t.replace(/\s+/g, ' ').trim()
  return mergeGlyphSplits(t)
}

/**
 * Trích text từ text layer của pdf.js bằng vị trí thực (getBoundingClientRect) của từng span.
 * Dùng để phát hiện gap thực giữa các span — phân biệt ranh giới từ vs ký tự liền trong từ.
 * mergeGlyphSplits trong cleanPdfText sẽ xử lý nốt những ký tự mà PDF lưu với word-space thực.
 */
function extractTextFromTextLayer(container: Element): string {
  const rawSpans = Array.from(container.querySelectorAll('span'))

  type Item = { text: string; left: number; right: number; top: number; height: number }
  const items: Item[] = []

  for (const span of rawSpans) {
    const t = span.textContent ?? ''
    if (!t) continue
    const r = span.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) continue
    items.push({ text: t, left: r.left, right: r.right, top: r.top, height: r.height })
  }

  if (items.length === 0) return cleanPdfText(container.textContent ?? '')

  // Sắp xếp theo dòng (top), trong cùng dòng theo cột (left)
  items.sort((a, b) => {
    const lineH = Math.max(a.height, b.height)
    return Math.abs(a.top - b.top) < lineH * 0.5 ? a.left - b.left : a.top - b.top
  })

  // Tính ngưỡng gap từ phân phối thực tế của trang: dùng gap trung vị của
  // các gap dương để ước lượng khoảng cách trong-từ thông thường.
  const positiveGaps: number[] = []
  for (let i = 1; i < items.length; i++) {
    const prev = items[i - 1]
    const curr = items[i]
    const lineH = Math.max(prev.height, curr.height)
    if (curr.top - prev.top < lineH * 0.5) {
      const g = curr.left - prev.right
      if (g > 0) positiveGaps.push(g)
    }
  }
  positiveGaps.sort((a, b) => a - b)
  // Ngưỡng = giá trị ở percentile 35 (ranh giới giữa gap nhỏ trong-từ và gap lớn liên-từ)
  const pctIdx = Math.floor(positiveGaps.length * 0.35)
  const adaptiveThreshold = positiveGaps.length > 4 ? positiveGaps[pctIdx] * 1.8 : 4

  let result = ''
  for (let i = 0; i < items.length; i++) {
    const curr = items[i]
    if (i === 0) { result = curr.text; continue }
    const prev = items[i - 1]

    const lineH = Math.max(prev.height, curr.height)
    const isNewLine = curr.top - prev.top > lineH * 0.5

    if (isNewLine) {
      result += ' ' + curr.text
    } else {
      const gap = curr.left - prev.right
      result += gap <= adaptiveThreshold ? curr.text : ' ' + curr.text
    }
  }

  return cleanPdfText(result)
}

function collectPdfVisibleText(maxBlocks: number): string {
  const seen = new Set<Element>()
  const parts: string[] = []
  for (const sel of PDF_TEXT_SELECTORS) {
    document.querySelectorAll(sel).forEach((container) => {
      if (seen.has(container)) return
      seen.add(container)
      const t = extractTextFromTextLayer(container)
      if (t) parts.push(t)
    })
    if (parts.length >= maxBlocks) break
  }
  return parts.slice(0, maxBlocks).join(' ').trim()
}

/**
 * Chia text thành các chunk để Web Speech API đọc liền mạch:
 * - Ưu tiên cắt tại dấu câu kết thúc câu (.!?…;) hoặc dấu phẩy khi chunk quá dài.
 * - Không cắt giữa chừng một từ.
 * - Mỗi chunk ≤ maxChunkLen ký tự để tránh timeout/lỗi TTS trên một số trình duyệt.
 */
function splitSpeakChunks(text: string, maxChunkLen = 300): string[] {
  const normalized = text.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()
  if (!normalized) return []
  if (normalized.length <= maxChunkLen) return [normalized]

  // Tách tại câu trước (dấu kết thúc câu + khoảng trắng)
  const sentences = normalized.split(/(?<=[.!?…])\s+/).map((s) => s.trim()).filter(Boolean)

  const out: string[] = []
  let buf = ''

  for (const sentence of sentences) {
    const candidate = buf ? `${buf} ${sentence}` : sentence
    if (candidate.length <= maxChunkLen) {
      buf = candidate
    } else {
      // flush buffer trước
      if (buf) { out.push(buf.trim()); buf = '' }

      if (sentence.length <= maxChunkLen) {
        buf = sentence
      } else {
        // Câu quá dài: cắt tại dấu phẩy trước
        const byComma = sentence.split(/(?<=[,;:])\s+/).map((s) => s.trim()).filter(Boolean)
        let subBuf = ''
        for (const part of byComma) {
          const c2 = subBuf ? `${subBuf} ${part}` : part
          if (c2.length <= maxChunkLen) {
            subBuf = c2
          } else {
            if (subBuf) { out.push(subBuf.trim()); subBuf = '' }
            // Phần vẫn quá dài: cắt theo từ
            const words = part.split(/\s+/)
            let wordBuf = ''
            for (const w of words) {
              const c3 = wordBuf ? `${wordBuf} ${w}` : w
              if (c3.length > maxChunkLen && wordBuf) {
                out.push(wordBuf.trim())
                wordBuf = w
              } else {
                wordBuf = c3
              }
            }
            if (wordBuf.trim()) subBuf = wordBuf.trim()
          }
        }
        if (subBuf.trim()) buf = subBuf.trim()
      }
    }
  }
  if (buf.trim()) out.push(buf.trim())
  return out.filter(Boolean)
}

export function TextToSpeech({ sourceText, onOutput }: TextToSpeechProps) {
  const [supported, setSupported] = useState(true)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [speed, setSpeed] = useState<SpeedMode>('normal')
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [progress, setProgress] = useState(0)
  const [currentSentence, setCurrentSentence] = useState('')
  const [selectionTick, setSelectionTick] = useState(0)
  /** Văn bản người dùng nhập/sửa thủ công — ưu tiên cao nhất khi không rỗng */
  const [manualText, setManualText] = useState('')
  const [showManual, setShowManual] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const chunkIndexRef = useRef(0)
  const chunksRef = useRef<string[]>([])
  const speakNextRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    const onSel = () => setSelectionTick((n) => n + 1)
    document.addEventListener('selectionchange', onSel)
    return () => document.removeEventListener('selectionchange', onSel)
  }, [])

  const detectedText = useMemo(() => {
    const selected = sourceText?.trim()
    if (selected) return cleanPdfText(selected)
    if (typeof window === 'undefined') return ''
    const selectedWindowText = window.getSelection?.()?.toString().trim()
    if (selectedWindowText) return cleanPdfText(selectedWindowText)
    return collectPdfVisibleText(12)
  }, [sourceText, selectionTick])

  /** Text thực sự dùng để đọc: ưu tiên manualText nếu có */
  const fullText = manualText.trim() || detectedText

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
    return (
      voices.find((voice) => voice.lang.toLowerCase().startsWith('vi')) ||
      voices.find((voice) => /viet/i.test(voice.name)) ||
      voices[0]
    )
  }, [voices])

  const startProgressTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    setProgress(0)
    timerRef.current = setInterval(() => {
      setProgress((prev) => Math.min(95, prev + 2))
    }, 450)
  }

  const stopProgressTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const finishSpeaking = useCallback(() => {
    setStatus('idle')
    setProgress(100)
    stopProgressTimer()
    chunkIndexRef.current = 0
    chunksRef.current = []
  }, [])

  const handlePlay = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return

    const text = (manualText.trim() || detectedText).trim()
    if (!text) return

    window.speechSynthesis.cancel()
    stopProgressTimer()

    const chunks = splitSpeakChunks(text)
    if (chunks.length === 0) return

    chunksRef.current = chunks
    chunkIndexRef.current = 0

    const rate = SPEED_MAP[speed]
    const voice = bestVoice

    const speakNext = () => {
      const i = chunkIndexRef.current
      const list = chunksRef.current
      if (i >= list.length) {
        finishSpeaking()
        setCurrentSentence('')
        return
      }

      const chunk = list[i]
      setCurrentSentence(chunk.slice(0, 200) + (chunk.length > 200 ? '…' : ''))

      const utterance = new SpeechSynthesisUtterance(chunk)
      utterance.lang = voice?.lang || 'vi-VN'
      if (voice) utterance.voice = voice
      utterance.rate = rate

      utterance.onstart = () => {
        if (i === 0) {
          setStatus('playing')
          startProgressTimer()
        }
        try {
          window.speechSynthesis.resume()
        } catch {
          /* ignore */
        }
      }

      utterance.onend = () => {
        chunkIndexRef.current = i + 1
        const pct = Math.round(((i + 1) / list.length) * 100)
        setProgress(Math.min(95, pct))
        window.setTimeout(() => speakNextRef.current?.(), 0)
      }

      utterance.onerror = () => {
        finishSpeaking()
      }

      window.speechSynthesis.speak(utterance)
    }

    speakNextRef.current = speakNext

    window.speechSynthesis.cancel()
    window.setTimeout(() => {
      try {
        window.speechSynthesis.resume()
      } catch {
        /* ignore */
      }
      chunkIndexRef.current = 0
      speakNext()
    }, 50)
  }, [fullText, speed, bestVoice, finishSpeaking])

  const handleStop = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    speakNextRef.current = null
    finishSpeaking()
    setCurrentSentence('')
  }

  const handlePauseResume = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    if (status === 'playing') {
      window.speechSynthesis.pause()
      setStatus('paused')
      return
    }
    if (status === 'paused') {
      try {
        window.speechSynthesis.resume()
      } catch {
        /* ignore */
      }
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
      {/* Văn bản phát hiện tự động */}
      <div className="rounded-xl border border-slate-700 bg-slate-800 p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs text-slate-400">
            {manualText.trim() ? 'Văn bản nhập tay (đang dùng)' : 'Văn bản tự động nhận dạng'}
          </p>
          <button
            type="button"
            onClick={() => {
              setShowManual((v) => !v)
              if (!showManual && !manualText && detectedText) setManualText(detectedText)
            }}
            className="text-xs text-blue-400 hover:text-blue-300 underline underline-offset-2"
          >
            {showManual ? 'Ẩn' : 'Sửa / Nhập tay'}
          </button>
        </div>
        <p className="text-sm text-slate-200 leading-relaxed line-clamp-4">
          {fullText ||
            'Chưa có văn bản. Bôi đen đoạn trong PDF (hoặc đợi trang tải xong), rồi bấm Phát.'}
        </p>
      </div>

      {/* Ô sửa / nhập thủ công — dùng khi PDF bị lỗi encoding font cũ */}
      {showManual && (
        <div className="rounded-xl border border-blue-700/60 bg-slate-800/80 p-3 space-y-2">
          <p className="text-xs text-blue-300">
            Nhập hoặc sửa văn bản đúng ở đây — hệ thống sẽ đọc nội dung này thay vì văn bản tự động nhận dạng.
          </p>
          <textarea
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="Dán hoặc gõ văn bản cần đọc..."
            rows={5}
            className="w-full rounded-lg border border-slate-600 bg-slate-900 text-slate-100 text-sm px-3 py-2 resize-y focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setManualText(detectedText)}
              className="rounded-lg border border-slate-600 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs px-3 py-1.5"
            >
              Lấy text tự động
            </button>
            <button
              type="button"
              onClick={() => { setManualText(''); setShowManual(false) }}
              className="rounded-lg border border-slate-600 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs px-3 py-1.5"
            >
              Xoá & dùng tự động
            </button>
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs text-slate-400 mb-2">Tốc độ đọc</label>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setSpeed('slow')}
            className={`rounded-lg py-2 text-xs font-semibold border ${speed === 'slow' ? 'bg-blue-600 border-blue-500 text-white' : 'border-slate-700 bg-slate-800 text-slate-300'}`}
          >
            Chậm
          </button>
          <button
            type="button"
            onClick={() => setSpeed('normal')}
            className={`rounded-lg py-2 text-xs font-semibold border ${speed === 'normal' ? 'bg-blue-600 border-blue-500 text-white' : 'border-slate-700 bg-slate-800 text-slate-300'}`}
          >
            Bình thường
          </button>
          <button
            type="button"
            onClick={() => setSpeed('fast')}
            className={`rounded-lg py-2 text-xs font-semibold border ${speed === 'fast' ? 'bg-blue-600 border-blue-500 text-white' : 'border-slate-700 bg-slate-800 text-slate-300'}`}
          >
            Nhanh
          </button>
        </div>
      </div>

      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full bg-blue-500 transition-all" style={{ width: `${progress}%` }} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handlePlay}
          disabled={!fullText.trim()}
          className="rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed py-2 text-xs font-bold text-white"
        >
          Phát
        </button>
        <button type="button" onClick={handleStop} className="rounded-lg bg-rose-600 hover:bg-rose-700 py-2 text-xs font-bold text-white">
          Dừng
        </button>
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
