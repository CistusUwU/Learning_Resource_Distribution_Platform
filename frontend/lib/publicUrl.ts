/**
 * Ảnh bìa / file trong DB dạng `/uploads/...`.
 * Dùng URL tương đối cùng origin với Next — `next.config.js` rewrite proxy sang Nest,
 * tránh mixed content (HTTPS ngrok + http://localhost:3001).
 */
export function publicUploadUrl(path: string | undefined | null): string {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  const normalized = path.startsWith('/') ? path : `/${path}`
  if (normalized.startsWith('/uploads/')) {
    return normalized
  }
  const base = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001')
    .replace(/\/api\/?$/, '')
    .replace(/\/$/, '')
  return `${base}${normalized}`
}
