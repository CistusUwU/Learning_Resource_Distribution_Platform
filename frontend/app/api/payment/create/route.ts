import { NextRequest, NextResponse } from 'next/server';

const BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
const API_BASE = `${BASE}/api`;

/**
 * POST /api/payment/create
 * Proxy to NestJS backend. Forwards Authorization and body.
 * Returns { paymentUrl, txnRef } for redirect to VNPay.
 */
export async function POST(request: NextRequest) {
  const auth = request.headers.get('authorization');
  if (!auth) {
    return NextResponse.json(
      { message: 'Authorization required' },
      { status: 401 }
    );
  }

  let body: { orderId: string; method: 'VNPAY_QR' | 'VNPAY_ATM'; bankCode?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: 'Invalid JSON body' },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(`${API_BASE}/payment/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: auth,
      },
      body: JSON.stringify(body),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        data,
        { status: res.status }
      );
    }

    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { message: 'Payment service unavailable' },
      { status: 502 }
    );
  }
}
