import { NextResponse } from 'next/server';
import pkg from '../../../package.json';

const HEALTH_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
};

function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export function GET() {
  const supabaseConfigured = isSupabaseConfigured();
  const appwriteConfigured = Boolean(
    process.env.APPWRITE_PROJECT_ID && process.env.APPWRITE_API_KEY && process.env.APPWRITE_MEDIA_BUCKET_ID,
  );

  return NextResponse.json(
    {
      ok: supabaseConfigured,
      service: 'nexora',
      version: pkg.version,
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'production',
      checks: {
        supabaseConfigured,
        appwriteConfigured,
      },
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    {
      status: supabaseConfigured ? 200 : 503,
      headers: HEALTH_HEADERS,
    },
  );
}

export function HEAD() {
  return new NextResponse(null, {
    status: isSupabaseConfigured() ? 200 : 503,
    headers: HEALTH_HEADERS,
  });
}
