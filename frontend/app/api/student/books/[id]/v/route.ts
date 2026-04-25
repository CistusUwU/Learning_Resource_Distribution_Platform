import { NextRequest, NextResponse } from 'next/server'

const BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '')
const API_BASE = `${BASE}/api`
const UPLOADS_BASE = BASE

export const dynamic = 'force-dynamic'
export const revalidate = 0

/**
 * GET /api/student/books/[id]/v
 * Proxy PDF for students. Verifies user owns the book via user-library before serving.
 * Accepts token via query ?token=xxx or Authorization header.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  const bookId = parseInt(id, 10)
  if (!id || isNaN(bookId)) {
    return NextResponse.json({ error: 'Invalid book ID' }, { status: 400 })
  }

  const token =
    request.nextUrl.searchParams.get('token') ||
    request.headers.get('authorization')?.replace('Bearer ', '')

  if (!token) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 }
    )
  }

  try {
    const libRes = await fetch(`${API_BASE}/user-library`, {
      headers: { Authorization: `Bearer ${token}` },
    })

    if (!libRes.ok) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const library = (await libRes.json()) as { book: { id: number } }[]
    const ownsBook = library?.some((item) => item.book?.id === bookId)

    if (!ownsBook) {
      return NextResponse.json(
        { error: 'Book not found in your library' },
        { status: 403 }
      )
    }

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

    // Sau migrate Supabase/Cloudinary: file_path là URL public — redirect, không ghép BASE + path.
    if (/^https?:\/\//i.test(filePath)) {
      return NextResponse.redirect(filePath, 302)
    }

    const pdfUrl = `${UPLOADS_BASE}${filePath.startsWith('/') ? '' : '/'}${filePath}`
    const pdfRes = await fetch(pdfUrl)

    if (pdfRes.status === 204 || !pdfRes.ok) {
      return NextResponse.json(
        { error: 'Failed to fetch PDF' },
        { status: pdfRes.status === 204 ? 502 : pdfRes.status }
      )
    }

    const buf = await pdfRes.arrayBuffer()
    if (buf.byteLength === 0) {
      return NextResponse.json(
        { error: 'PDF is empty' },
        { status: 502 }
      )
    }

    const contentType = pdfRes.headers.get('content-type') || 'application/pdf'

    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': contentType.startsWith('application/pdf')
          ? contentType
          : 'application/pdf',
        'Content-Disposition': 'inline',
        'Content-Length': String(buf.byteLength),
        'Cache-Control': 'private, max-age=60',
      },
    })
  } catch (e) {
    console.error('[student books pdf]', e)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
