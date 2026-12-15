import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { toPublicErrorMessage, validateCampaignPayload } from '@/lib/contracts.mjs';

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const validation = validateCampaignPayload(payload?.campaign, payload?.questions);
    const firstError = Object.values(validation)[0];
    if (firstError) return NextResponse.json({ error: firstError, fieldErrors: validation }, { status: 400 });

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401 });
    const { data, error } = await supabase.rpc('create_campaign', {
      p_campaign: payload.campaign,
      p_questions: payload.questions,
    });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Campaign could not be created. Review the details and try again.') }, { status: 400 });
    return NextResponse.json({ campaign: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Campaign could not be created. Check your connection and try again.' }, { status: 500 });
  }
}
