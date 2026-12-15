import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const { data, error } = await supabase.rpc('start_campaign_attempt', { p_campaign_id: id, p_join_code: body.joinCode ?? null });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') }, { status: 400 });
    return NextResponse.json({ attempt: data });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.') : 'Attempt could not be started.' }, { status: 500 });
  }
}
