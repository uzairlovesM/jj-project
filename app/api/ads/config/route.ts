import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { checkRateLimit, isAllowedAdScriptUrl, parseJsonObject, PRIVATE_NO_STORE_HEADERS, timingSafeEqualStrings } from '@/lib/api-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type AdZone = { id: string; src: string; label: string; enabled?: boolean };

const DEFAULT_CONFIG = {
  enabled: true,
  grace_period_ms: 0,
  cooldown_ms: 30_000,
  zones: [
    { id: '12514949', src: 'https://n6wxm.com/vignette.min.js', label: 'vignette', enabled: true },
    { id: '12514954', src: 'https://nap5k.com/tag.min.js', label: 'ipp', enabled: true },
  ] as AdZone[],
  blocked_prefixes: ['/arena/ludo', '/arena/chess', '/arena/connect-4'],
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

function isAuthorizedAdmin(request: Request) {
  const secret = process.env.ADS_ADMIN_SECRET || process.env.CRON_SECRET;
  if (!secret) return false;
  const authHeader = request.headers.get('authorization') || '';
  return timingSafeEqualStrings(authHeader, `Bearer ${secret}`);
}

export async function GET(request: Request) {
  try {
    const wantsStats = new URL(request.url).searchParams.get('stats') === '1';
    if (wantsStats) {
      if (!isAuthorizedAdmin(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
      }
      const admin = getAdminClient();
      if (!admin) {
        return NextResponse.json({ error: 'Admin client unavailable' }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });
      }
      const [configRes, loadedRes, blockedRes] = await Promise.all([
        admin.from('nexora_ad_config').select('*').eq('id', 'default').maybeSingle(),
        admin.from('nexora_ad_events').select('id', { count: 'exact', head: true }).eq('status', 'loaded'),
        admin.from('nexora_ad_events').select('id', { count: 'exact', head: true }).eq('status', 'blocked'),
      ]);
      return NextResponse.json(
        {
          config: configRes.data ?? DEFAULT_CONFIG,
          stats: { loaded: loadedRes.count ?? 0, blocked: blockedRes.count ?? 0 },
        },
        { headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    const supabase = getPublicClient();
    if (!supabase) {
      return NextResponse.json(DEFAULT_CONFIG, {
        headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=180' },
      });
    }

    const { data, error } = await supabase
      .from('nexora_ad_config')
      .select('enabled,grace_period_ms,cooldown_ms,zones,blocked_prefixes')
      .eq('id', 'default')
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(DEFAULT_CONFIG, {
        headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=180' },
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
      { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=180' } },
    );
  } catch {
    return NextResponse.json(DEFAULT_CONFIG, {
      headers: { 'Cache-Control': 'public, max-age=30' },
    });
  }
}

export async function PATCH(request: Request) {
  if (!isAuthorizedAdmin(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
  }
  try {
    const body = await parseJsonObject(request);
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const admin = getAdminClient();
    if (!admin) {
      return NextResponse.json({ error: 'Admin client unavailable.' }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof body.enabled === 'boolean') patch.enabled = body.enabled;
    if (typeof body.grace_period_ms === 'number' && body.grace_period_ms >= 0 && body.grace_period_ms <= 600_000) {
      patch.grace_period_ms = Math.floor(body.grace_period_ms);
    }
    if (typeof body.cooldown_ms === 'number' && body.cooldown_ms >= 10_000 && body.cooldown_ms <= 3_600_000) {
      patch.cooldown_ms = Math.floor(body.cooldown_ms);
    }
    if (Array.isArray(body.blocked_prefixes)) {
      patch.blocked_prefixes = body.blocked_prefixes
        .filter((p): p is string => typeof p === 'string' && p.startsWith('/'))
        .slice(0, 30);
    }
    if (Array.isArray(body.zones)) {
      patch.zones = body.zones
        .filter(
          (z): z is AdZone =>
            Boolean(z) &&
            typeof z === 'object' &&
            typeof (z as AdZone).id === 'string' &&
            typeof (z as AdZone).src === 'string' &&
            isAllowedAdScriptUrl((z as AdZone).src),
        )
        .slice(0, 10);
    }

    const { data, error } = await admin
      .from('nexora_ad_config')
      .update(patch)
      .eq('id', 'default')
      .select('enabled,grace_period_ms,cooldown_ms,zones,blocked_prefixes,updated_at')
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'Could not update ad config.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    return NextResponse.json({ updated: true, config: data }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Update failed.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonObject(request);
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const rawIp = request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
    const ip = rawIp.slice(0, 64).replace(/[^a-fA-F0-9:.]/g, '') || 'anon';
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
