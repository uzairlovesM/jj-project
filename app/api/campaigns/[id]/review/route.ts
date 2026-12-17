import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isValidUuid, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export async function GET(request: Request) {
  try {
    const attemptId = new URL(request.url).searchParams.get('attempt');
    if (!isValidUuid(attemptId)) {
      return NextResponse.json({ error: 'A valid attempt reference is required.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
    const { data, error } = await supabase.rpc('get_campaign_review', { p_attempt_id: attemptId });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    return NextResponse.json({ review: data }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.') : 'Review could not be loaded.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
