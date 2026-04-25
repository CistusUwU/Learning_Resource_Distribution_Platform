import { NextRequest, NextResponse } from 'next/server';

function backendBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '').replace(/\/$/, '');
}

/**
 * Proxy IPN VNPay → NestJS. Dùng khi VNPAY_IPN_URL trỏ tunnel frontend (ngrok :3000) thay vì backend.
 */
export async function GET(request: NextRequest) {
  const qs = request.nextUrl.searchParams.toString();
  const target = `${backendBase()}/api/payment/vnpay-ipn${qs ? `?${qs}` : ''}`;

  try {
    const res = await fetch(target, { method: 'GET' });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        'Content-Type': res.headers.get('content-type') || 'application/json; charset=utf-8',
      },
    });
  } catch {
    return NextResponse.json({ RspCode: '99', Message: 'Proxy error' }, { status: 502 });
  }
}
