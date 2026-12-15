import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { toPublicErrorMessage } from '@/lib/contracts.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (typeof body.reason !== 'string' || body.reason.trim().length < 5 || body.reason.trim().length > 1000) {
      return NextResponse.json({ error: 'Explain the issue in 5–1,000 characters.' }, { status: 400 });
    }
    if (!['profile', 'campaign', 'message'].includes(body.type) || typeof body.id !== 'string' || !UUID.test(body.id)) {
      return NextResponse.json({ error: 'Choose a valid profile, campaign or message to report.' }, { status: 400 });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401 });
    const row = {
      reporter_id: user.id,
      reported_profile_id: body.type === 'profile' ? body.id : null,
      campaign_id: body.type === 'campaign' ? body.id : null,
      message_id: body.type === 'message' ? body.id : null,
      reason: body.reason.trim(),
    };
    const { error } = await supabase.from('nexora_reports').insert(row);
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Your report could not be submitted. Please try again.') }, { status: 400 });
    return NextResponse.json({ reported: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Your report could not be submitted. Check your connection and try again.' }, { status: 500 });
  }
}
