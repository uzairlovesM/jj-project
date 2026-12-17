import { NextResponse } from 'next/server';

const HEALTH_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

export function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: 'nexora',
      version: '7.5',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: HEALTH_HEADERS,
    },
  );
}

export function HEAD() {
  return new NextResponse(null, {
    status: 200,
    headers: HEALTH_HEADERS,
  });
}
