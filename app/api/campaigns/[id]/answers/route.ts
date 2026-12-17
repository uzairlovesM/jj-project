import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isValidUuid, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'Invalid attempt identifier.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const body = await parseJsonObject(request);
    if (!body) {
      return NextResponse.json({ error: 'Invalid answer payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const { questionId, selectedOptions } = body;
    if (
      !isValidUuid(questionId) ||
      !Array.isArray(selectedOptions) ||
      selectedOptions.length > 20 ||
      selectedOptions.some((item: unknown) => typeof item !== 'string' || item.length > 500)
    ) {
      return NextResponse.json({ error: 'Invalid answer payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
    const { error } = await supabase.rpc('save_campaign_answer', {
      p_attempt_id: id,
      p_question_id: questionId,
      p_selected_options: selectedOptions,
    });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    return NextResponse.json({ saved: true }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.') : 'Answer could not be saved.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
