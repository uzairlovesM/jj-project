import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { checkRateLimit, isValidUuid, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export async function POST(request: Request) {
  try {
    const body = await parseJsonObject(request);
    if (!body) {
      return NextResponse.json({ error: 'Send a valid JSON payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    if (typeof body.reason !== 'string' || body.reason.trim().length < 5 || body.reason.trim().length > 1000) {
      return NextResponse.json({ error: 'Explain the issue in 5–1,000 characters.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    if (typeof body.type !== 'string' || !['profile', 'campaign', 'message'].includes(body.type) || !isValidUuid(body.id)) {
      return NextResponse.json({ error: 'Choose a valid profile, campaign or message to report.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });

    if (body.type === 'profile' && body.id === user.id) {
      return NextResponse.json({ error: 'You cannot report your own profile.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const rate = checkRateLimit(`report:${user.id}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many reports submitted. Please wait a moment before trying again.' },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(rate.retryAfterSeconds) } },
      );
    }

    const row = {
      reporter_id: user.id,
      reported_profile_id: body.type === 'profile' ? body.id : null,
      campaign_id: body.type === 'campaign' ? body.id : null,
      message_id: body.type === 'message' ? body.id : null,
      reason: body.reason.trim(),
    };
    const { error } = await supabase.from('nexora_reports').insert(row);
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Your report could not be submitted. Please try again.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    return NextResponse.json({ reported: true }, { status: 201, headers: PRIVATE_NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Your report could not be submitted. Check your connection and try again.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
