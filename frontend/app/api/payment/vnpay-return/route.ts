import { NextRequest, NextResponse } from 'next/server';

function backendBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '').replace(/\/$/, '');
}

/**
 * Alias cho VNPay Return URL dạng .../api/payment/vnpay-return (nhiều cấu hình .env cũ dùng nhầm).
 * Trang chuẩn là /payment/vnpay-return — route này gọi backend và chuyển hướng về cùng host người dùng đang mở.
 */
export async function GET(request: NextRequest) {
  const qs = request.nextUrl.searchParams.toString();
  if (!qs) {
    return NextResponse.redirect(new URL('/payment/failed?code=missing', request.url));
  }

  const target = `${backendBase()}/api/payment/vnpay-return?${qs}`;

  try {
    const res = await fetch(target, {
      method: 'GET',
      headers: {
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'manual',
    });

    const loc = res.headers.get('location');
    if (loc && [301, 302, 303, 307, 308].includes(res.status)) {
      try {
        const u = new URL(loc);
        return NextResponse.redirect(`${request.nextUrl.origin}${u.pathname}${u.search}`);
      } catch {
        return NextResponse.redirect(loc);
      }
    }

    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      const data = (await res.json()) as {
        success?: boolean;
        txnRef?: string;
        responseCode?: string;
        orderId?: string;
      };
      const origin = request.nextUrl.origin;
      if (data.success) {
        const p = new URLSearchParams();
        if (data.txnRef) p.set('txnRef', data.txnRef);
        if (data.orderId) p.set('orderId', data.orderId);
        return NextResponse.redirect(`${origin}/payment/success?${p.toString()}`);
      }
      return NextResponse.redirect(
        `${origin}/payment/failed?code=${encodeURIComponent(data.responseCode ?? '')}&txnRef=${encodeURIComponent(data.txnRef ?? '')}`,
      );
    }

    return NextResponse.redirect(new URL('/payment/failed?code=verify', request.url));
  } catch {
    return NextResponse.redirect(new URL('/payment/failed?code=network', request.url));
  }
}
