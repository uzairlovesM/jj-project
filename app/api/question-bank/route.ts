import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { toPublicErrorMessage, validateQuestionBankItem } from '@/lib/contracts.mjs';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const privateHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const search = params.get('q')?.trim() ?? '';
    const category = params.get('category')?.trim() ?? '';
    if (search.length > 80 || category.length > 60) {
      return NextResponse.json({ error: 'Search text or category is too long.' }, { status: 400, headers: privateHeaders });
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: privateHeaders });

    const { data, error } = await supabase.rpc('list_question_bank_items', {
      p_search: search || null,
      p_category: category || null,
    });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Your question library could not be loaded.') }, { status: 400, headers: privateHeaders });
    return NextResponse.json({ items: Array.isArray(data) ? data : [] }, { headers: privateHeaders });
  } catch {
    return NextResponse.json({ error: 'Your question library could not be loaded. Check your connection and try again.' }, { status: 500, headers: privateHeaders });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validation = validateQuestionBankItem(body?.item);
    const firstError = Object.values(validation)[0];
    if (firstError) return NextResponse.json({ error: firstError, fieldErrors: validation }, { status: 400, headers: privateHeaders });

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: privateHeaders });

    const { data, error } = await supabase.rpc('save_question_bank_item', { p_item: body.item });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Question could not be saved. Review it and try again.') }, { status: 400, headers: privateHeaders });
    return NextResponse.json({ item: data }, { status: body.item.id ? 200 : 201, headers: privateHeaders });
  } catch {
    return NextResponse.json({ error: 'Question could not be saved. Check your connection and try again.' }, { status: 500, headers: privateHeaders });
  }
}

export async function DELETE(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get('id') ?? '';
    if (!UUID.test(id)) return NextResponse.json({ error: 'Choose a valid saved question.' }, { status: 400, headers: privateHeaders });

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: privateHeaders });

    const { data, error } = await supabase.rpc('delete_question_bank_item', { p_item_id: id });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Question could not be deleted. Refresh and try again.') }, { status: 400, headers: privateHeaders });
    if (!data) return NextResponse.json({ error: 'Saved question not found.' }, { status: 404, headers: privateHeaders });
    return NextResponse.json({ deleted: true }, { headers: privateHeaders });
  } catch {
    return NextResponse.json({ error: 'Question could not be deleted. Check your connection and try again.' }, { status: 500, headers: privateHeaders });
  }
}
