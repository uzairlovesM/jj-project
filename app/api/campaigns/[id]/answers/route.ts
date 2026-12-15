import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { questionId, selectedOptions } = await request.json();
    if (typeof questionId !== 'string' || !Array.isArray(selectedOptions) || selectedOptions.some((item: unknown) => typeof item !== 'string')) {
      return NextResponse.json({ error: 'Invalid answer payload.' }, { status: 400 });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const { error } = await supabase.rpc('save_campaign_answer', { p_attempt_id: id, p_question_id: questionId, p_selected_options: selectedOptions });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') }, { status: 400 });
    return NextResponse.json({ saved: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.') : 'Answer could not be saved.' }, { status: 500 });
  }
}
