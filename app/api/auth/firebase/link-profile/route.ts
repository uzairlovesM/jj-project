import { NextResponse } from 'next/server';
import { checkRateLimit, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { verifyFirebaseSession } from '@/lib/dal/auth';
import { linkFirebaseUidToProfile } from '@/lib/dal/firebase-profile';

export const dynamic = 'force-dynamic';

function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const reqUrl = new URL(request.url);
    const originUrl = new URL(origin);
    if (originUrl.origin === reqUrl.origin) return true;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (appUrl && originUrl.origin === new URL(appUrl).origin) return true;
    return false;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403, headers: PRIVATE_NO_STORE_HEADERS });
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in with your existing account to link Firebase.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
  }

  const rate = checkRateLimit(`fb_link:${user.id}`, 10, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many link attempts. Please wait and try again.' },
      { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(rate.retryAfterSeconds) } },
    );
  }

  await parseJsonObject(request);
  const fbSession = await verifyFirebaseSession();
  if (!fbSession) {
    return NextResponse.json({ error: 'Sign in with Firebase first to link this account.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
  }

  const result = await linkFirebaseUidToProfile(fbSession.uid, user.id);
  if (!result.ok) {
    if (result.reason === 'already_linked') {
      return NextResponse.json({ error: 'This profile is already linked to a different Firebase account.' }, { status: 409, headers: PRIVATE_NO_STORE_HEADERS });
    }
    if (result.reason === 'not_configured') {
      return NextResponse.json({ error: 'Server profile bridge is not configured yet.' }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });
    }
    return NextResponse.json({ error: 'Could not link Firebase account right now.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }

  return NextResponse.json({ linked: true, profileId: user.id }, { headers: PRIVATE_NO_STORE_HEADERS });
}
