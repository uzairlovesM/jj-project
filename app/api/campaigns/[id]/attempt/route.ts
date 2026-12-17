import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isValidUuid, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'Invalid campaign identifier.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const body = (await parseJsonObject(request)) ?? {};
    const joinCode = typeof body.joinCode === 'string' ? body.joinCode.trim() || null : null;
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
    const { data, error } = await supabase.rpc('start_campaign_attempt', { p_campaign_id: id, p_join_code: joinCode });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    return NextResponse.json({ attempt: data }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.') : 'Attempt could not be started.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
