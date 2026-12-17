import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { checkRateLimit, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export async function POST(request: Request) {
  try {
    const body = await parseJsonObject(request);
    if (!body) {
      return NextResponse.json({ error: 'Enter a valid campaign code.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const code = body.code;
    if (typeof code !== 'string' || !/^[a-zA-Z0-9]{6,12}$/.test(code.trim())) {
      return NextResponse.json({ error: 'Enter a valid campaign code.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in before joining a campaign.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });

    const rate = checkRateLimit(`join:${user.id}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many join attempts. Please wait a moment and try again.' },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(rate.retryAfterSeconds) } },
      );
    }

    const { data, error } = await supabase.rpc('join_campaign_by_code', { p_join_code: code.trim().toUpperCase() });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    return NextResponse.json({ result: data }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.') : 'Could not join campaign.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
