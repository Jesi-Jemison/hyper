import { NextResponse } from 'next/server';

export function proxy() {
  if (process.env.VERCEL === '1' && process.env.HYPER_VERCEL_PROTECTED !== '1') {
    return new NextResponse('Hyper is awaiting deployment protection.', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
    });
  }
  return NextResponse.next();
}
