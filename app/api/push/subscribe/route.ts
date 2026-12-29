import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { checkRateLimit, isAllowedPushEndpoint, parseJsonObject } from '@/lib/api-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RESPONSE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
} as const;

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: RESPONSE_HEADERS });
    }

    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
    const { count } = await supabase
      .from('nexora_push_subscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('profile_id', user.id);

    return NextResponse.json(
      {
        configured: Boolean(publicKey),
        publicKey: publicKey || null,
        subscribed: (count ?? 0) > 0,
        deviceCount: count ?? 0,
      },
      { headers: RESPONSE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      { error: 'Push status could not be loaded.' },
      { status: 500, headers: RESPONSE_HEADERS },
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const [parsedBody, userResult] = await Promise.all([parseJsonObject(request), supabase.auth.getUser()]);
    const body = parsedBody ?? {};
    const user = userResult.data?.user;
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: RESPONSE_HEADERS });
    }

    const keys =
      body.keys && typeof body.keys === 'object' && !Array.isArray(body.keys)
        ? (body.keys as Record<string, unknown>)
        : null;
    const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';
    const p256dh = typeof keys?.p256dh === 'string' ? keys.p256dh.trim() : '';
    const auth = typeof keys?.auth === 'string' ? keys.auth.trim() : '';

    const rate = checkRateLimit(`push-sub:${user.id}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: RESPONSE_HEADERS });
    }
    if (!isAllowedPushEndpoint(endpoint) || p256dh.length < 16 || p256dh.length > 256 || auth.length < 8 || auth.length > 128) {
      return NextResponse.json(
        { error: 'A valid HTTPS Web Push subscription is required.' },
        { status: 400, headers: RESPONSE_HEADERS },
      );
    }

    const userAgent = (request.headers.get('user-agent') || '').slice(0, 300) || null;
    const { error } = await supabase.from('nexora_push_subscriptions').upsert(
      {
        profile_id: user.id,
        endpoint,
        p256dh,
        auth,
        user_agent: userAgent,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' },
    );

    if (error) {
      return NextResponse.json(
        { error: 'Could not save push subscription. Please try again.' },
        { status: 400, headers: RESPONSE_HEADERS },
      );
    }

    return NextResponse.json({ subscribed: true }, { status: 201, headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: 'Could not save push subscription.' },
      { status: 500, headers: RESPONSE_HEADERS },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const [parsedBody, userResult] = await Promise.all([parseJsonObject(request), supabase.auth.getUser()]);
    const body = parsedBody ?? {};
    const user = userResult.data?.user;
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: RESPONSE_HEADERS });
    }

    const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';
    const query = endpoint
      ? supabase.from('nexora_push_subscriptions').delete().eq('profile_id', user.id).eq('endpoint', endpoint)
      : supabase.from('nexora_push_subscriptions').delete().eq('profile_id', user.id);

    const { error } = await query;
    if (error) {
      return NextResponse.json(
        { error: 'Could not remove push subscription.' },
        { status: 400, headers: RESPONSE_HEADERS },
      );
    }

    return NextResponse.json({ unsubscribed: true }, { headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: 'Could not remove push subscription.' },
      { status: 500, headers: RESPONSE_HEADERS },
    );
  }
}
