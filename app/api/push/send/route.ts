import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient, resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { sendWebPushTickle } from '@/lib/web-push';
import { timingSafeEqualStrings } from '@/lib/api-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RESPONSE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
} as const;

/**
 * POST: Authenticated user sends a live background test push to their own devices.
 */
export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    const actor = await resolveNexoraActor(supabase);
    if (actor.status === 'firebase_unlinked') {
      return NextResponse.json(
        { error: 'Link your Firebase account to your Nexora profile in Settings first.', code: 'PROFILE_NOT_LINKED' },
        { status: 409, headers: RESPONSE_HEADERS },
      );
    }
    if (actor.status !== 'authenticated') {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const { data: subs, error } = await db
      .from('nexora_push_subscriptions')
      .select('id,endpoint')
      .eq('profile_id', userId);

    if (error) {
      return NextResponse.json({ error: 'Could not load push subscriptions.' }, { status: 400, headers: RESPONSE_HEADERS });
    }
    if (!subs?.length) {
      return NextResponse.json(
        { error: 'No registered push device found. Enable alerts first.' },
        { status: 404, headers: RESPONSE_HEADERS },
      );
    }

    const results = await Promise.all(
      subs.map(async (sub) => ({
        id: sub.id,
        result: await sendWebPushTickle(sub.endpoint),
      })),
    );

    const expiredIds = results.filter((r) => r.result.gone).map((r) => r.id);
    if (expiredIds.length) {
      await db.from('nexora_push_subscriptions').delete().in('id', expiredIds).eq('profile_id', userId);
    }

    const sent = results.filter((r) => r.result.ok).length;
    return NextResponse.json(
      {
        sent,
        total: subs.length,
        removedExpired: expiredIds.length,
      },
      { status: sent > 0 ? 200 : 502, headers: RESPONSE_HEADERS },
    );
  } catch {
    return NextResponse.json({ error: 'Push test failed.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}

/**
 * GET: Daily Vercel Cron trigger protected by CRON_SECRET.
 * Dispatches wake-up pushes to all active subscribed devices.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');
  if (!cronSecret || !authHeader || !timingSafeEqualStrings(authHeader, `Bearer ${cronSecret}`)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: RESPONSE_HEADERS });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: 'SUPABASE_SERVICE_ROLE_KEY is required for broadcast cron pushes.' },
      { status: 503, headers: RESPONSE_HEADERS },
    );
  }

  const pageSize = 200;
  let offset = 0;
  let sent = 0;
  let total = 0;
  let removedExpired = 0;

  while (true) {
    const { data: subs, error } = await admin
      .from('nexora_push_subscriptions')
      .select('id,endpoint')
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) {
      return NextResponse.json({ error: 'Could not read subscriptions.' }, { status: 500, headers: RESPONSE_HEADERS });
    }
    if (!subs?.length) break;
    total += subs.length;

    const results = await Promise.all(
      subs.map(async (sub) => ({
        id: sub.id,
        result: await sendWebPushTickle(sub.endpoint),
      })),
    );

    const expiredIds = results.filter((r) => r.result.gone).map((r) => r.id);
    if (expiredIds.length) {
      await admin.from('nexora_push_subscriptions').delete().in('id', expiredIds);
      removedExpired += expiredIds.length;
    }
    sent += results.filter((r) => r.result.ok).length;
    if (subs.length < pageSize) break;
    offset += pageSize;
  }

  return NextResponse.json({ sent, total, removedExpired }, { headers: RESPONSE_HEADERS });
}
