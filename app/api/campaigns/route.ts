import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { toPublicErrorMessage, validateCampaignPayload } from '@/lib/contracts.mjs';
import { checkRateLimit, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export async function POST(request: Request) {
  try {
    const payload = await parseJsonObject(request);
    if (!payload) return NextResponse.json({ error: 'Send a valid JSON payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    const validation = validateCampaignPayload(payload?.campaign, payload?.questions);
    const firstError = Object.values(validation)[0];
    if (firstError) return NextResponse.json({ error: firstError, fieldErrors: validation }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
    const rate = checkRateLimit(`campaigns:${user.id}`, 15, 60_000);
    if (!rate.allowed) return NextResponse.json({ error: 'Too many requests. Please wait a moment.' }, { status: 429, headers: PRIVATE_NO_STORE_HEADERS });
    const { data, error } = await supabase.rpc('create_campaign', {
      p_campaign: payload.campaign,
      p_questions: payload.questions,
    });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Campaign could not be created. Review the details and try again.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    return NextResponse.json({ campaign: data }, { status: 201, headers: PRIVATE_NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Campaign could not be created. Check your connection and try again.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
