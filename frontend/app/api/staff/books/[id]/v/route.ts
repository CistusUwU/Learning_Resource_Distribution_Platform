import { NextRequest, NextResponse } from 'next/server'

const BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '')
const API_BASE = `${BASE}/api`
const UPLOADS_BASE = BASE

// Tránh cache khiến response thành 204 hoặc body rỗng
export const dynamic = 'force-dynamic'
export const revalidate = 0

/**
 * GET /api/staff/books/[id]/v
 * Proxy PDF từ backend. Path ngắn, không chứa "preview"/"pdf" để giảm bị extension chặn.
 * Trả về PDF với Content-Disposition: inline để xem trong iframe.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  const bookId = parseInt(id, 10)
  if (!id || isNaN(bookId)) {
    return NextResponse.json({ error: 'Invalid book ID' }, { status: 400 })
  }

  try {
    const bookRes = await fetch(`${API_BASE}/books/${bookId}`)
    if (!bookRes.ok) {
      return NextResponse.json(
        { error: 'Book not found' },
        { status: bookRes.status }
      )
    }
    const book = (await bookRes.json()) as { file_path?: string }
    const filePath = book?.file_path
    if (!filePath || typeof filePath !== 'string') {
      return NextResponse.json(
        { error: 'PDF not available' },
        { status: 404 }
      )
    }

    if (/^https?:\/\//i.test(filePath)) {
      return NextResponse.redirect(filePath, 302)
    }

    const pdfUrl = `${UPLOADS_BASE}${filePath.startsWith('/') ? '' : '/'}${filePath}`
    const pdfRes = await fetch(pdfUrl)
    // 204 No Content hoặc không ok → báo lỗi (PDF.js cần 200 + body)
    if (pdfRes.status === 204 || !pdfRes.ok) {
      const errorText = await pdfRes.text().catch(() => '')
      console.error('[books pdf proxy] Failed to fetch PDF:', pdfUrl, 'status:', pdfRes.status, 'response:', errorText.substring(0, 200))
      return NextResponse.json(
        { error: 'Failed to fetch PDF' },
        { status: pdfRes.status === 204 ? 502 : pdfRes.status }
      )
    }

    const buf = await pdfRes.arrayBuffer()
    if (buf.byteLength === 0) {
      console.error('[books pdf proxy] Empty PDF body from:', pdfUrl)
      return NextResponse.json(
        { error: 'PDF is empty' },
        { status: 502 }
      )
    }

    const backendContentType = pdfRes.headers.get('content-type') || 'application/pdf'
    if (!backendContentType.startsWith('application/pdf')) {
      console.warn('[books pdf proxy] Unexpected Content-Type from backend:', backendContentType, 'for URL:', pdfUrl)
    }

    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': backendContentType.startsWith('application/pdf')
          ? backendContentType
          : 'application/pdf',
        'Content-Disposition': 'inline',
        'Content-Length': String(buf.byteLength),
        'Cache-Control': 'private, max-age=60',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET',
      },
    })
  } catch (e) {
    console.error('[books pdf proxy]', e)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
