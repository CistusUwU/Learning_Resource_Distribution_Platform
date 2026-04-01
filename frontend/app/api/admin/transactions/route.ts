import { NextRequest, NextResponse } from 'next/server';

const BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
const API_BASE = `${BASE}/api`;

/**
 * GET /api/admin/transactions — proxy to NestJS admin/transactions.
 * Forward Authorization. Backend enforces is_admin via AdminGuard.
 */
export async function GET(request: NextRequest) {
  const auth = request.headers.get('authorization');
  if (!auth) {
    return NextResponse.json({ message: 'Authorization required' }, { status: 401 });
  }

  const url = new URL(request.url);
  const query = url.searchParams.toString();

  try {
    const res = await fetch(`${API_BASE}/admin/transactions${query ? `?${query}` : ''}`, {
      headers: { Authorization: auth },
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: 'Service unavailable' }, { status: 502 });
  }
}
