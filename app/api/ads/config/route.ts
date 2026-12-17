import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { checkRateLimit, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type AdZone = { id: string; src: string; label: string; enabled?: boolean };

const DEFAULT_CONFIG = {
  enabled: true,
  grace_period_ms: 60_000,
  cooldown_ms: 180_000,
  zones: [
    { id: '12514949', src: 'https://n6wxm.com/vignette.min.js', label: 'vignette', enabled: true },
    { id: '12514954', src: 'https://nap5k.com/tag.min.js', label: 'ipp', enabled: true },
  ] as AdZone[],
  blocked_prefixes: [
    '/login',
    '/onboarding',
    '/messages',
    '/friends',
    '/settings',
    '/notifications',
    '/profile',
    '/campaigns',
    '/auth',
    '/arena/ludo',
    '/arena/chess',
    '/arena/connect-4',
  ],
};

function getPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function GET() {
  try {
    const supabase = getPublicClient();
    if (!supabase) {
      return NextResponse.json(DEFAULT_CONFIG, {
        headers: { 'Cache-Control': 'public, max-age=120, stale-while-revalidate=300' },
      });
    }

    const { data, error } = await supabase
      .from('nexora_ad_config')
      .select('enabled,grace_period_ms,cooldown_ms,zones,blocked_prefixes')
      .eq('id', 'default')
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(DEFAULT_CONFIG, {
        headers: { 'Cache-Control': 'public, max-age=120, stale-while-revalidate=300' },
      });
    }

    return NextResponse.json(
      {
        enabled: Boolean(data.enabled),
        grace_period_ms: typeof data.grace_period_ms === 'number' ? data.grace_period_ms : DEFAULT_CONFIG.grace_period_ms,
        cooldown_ms: typeof data.cooldown_ms === 'number' ? data.cooldown_ms : DEFAULT_CONFIG.cooldown_ms,
        zones: Array.isArray(data.zones) ? data.zones : DEFAULT_CONFIG.zones,
        blocked_prefixes: Array.isArray(data.blocked_prefixes) ? data.blocked_prefixes : DEFAULT_CONFIG.blocked_prefixes,
      },
      { headers: { 'Cache-Control': 'public, max-age=120, stale-while-revalidate=300' } },
    );
  } catch {
    return NextResponse.json(DEFAULT_CONFIG, {
      headers: { 'Cache-Control': 'public, max-age=60' },
    });
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonObject(request);
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
    const rate = checkRateLimit(`ads-telemetry:${ip}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many requests.' },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(rate.retryAfterSeconds) } },
      );
    }

    const zoneId = typeof body.zoneId === 'string' && /^\d{4,16}$/.test(body.zoneId) ? body.zoneId : '';
    const status = body.status === 'loaded' || body.status === 'blocked' ? body.status : '';
    const pathname =
      typeof body.pathname === 'string' && body.pathname.startsWith('/') ? body.pathname.slice(0, 80) : '/';

    if (!zoneId || !status) {
      return NextResponse.json({ error: 'Invalid telemetry payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const admin = getAdminClient();
    if (admin) {
      await admin.from('nexora_ad_events').insert({ zone_id: zoneId, status, pathname });
    }

    return NextResponse.json({ ok: true }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
