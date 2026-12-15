import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { toPublicErrorMessage } from '@/lib/contracts.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401 });

    if (body.recipientId !== undefined) {
      if (typeof body.recipientId !== 'string' || !UUID.test(body.recipientId)) return NextResponse.json({ error: 'Choose a valid recipient.' }, { status: 400 });
      if (body.recipientId === user.id) return NextResponse.json({ error: 'You cannot start a conversation with yourself.' }, { status: 400 });
      const initialMessage = body.initialMessage === undefined || body.initialMessage === null ? null : body.initialMessage;
      if (initialMessage !== null && (typeof initialMessage !== 'string' || initialMessage.trim().length < 1 || initialMessage.length > 2000)) {
        return NextResponse.json({ error: 'An initial message must be 1–2,000 characters.' }, { status: 400 });
      }
      const { data, error } = await supabase.rpc('open_direct_conversation', {
        p_recipient_id: body.recipientId,
        p_initial_message: initialMessage?.trim() ?? null,
      });
      if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Conversation could not be opened. Check the recipient and try again.') }, { status: 400 });
      return NextResponse.json({ conversationId: data.conversation_id, requestSent: data.request_sent === true });
    }

    if (body.title !== undefined || body.memberIds !== undefined) {
      if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 80) return NextResponse.json({ error: 'Group name must be 1–80 characters.' }, { status: 400 });
      if (!Array.isArray(body.memberIds) || body.memberIds.length < 2 || body.memberIds.length > 100 || body.memberIds.some((id: unknown) => typeof id !== 'string' || !UUID.test(id)) || new Set(body.memberIds).size !== body.memberIds.length) {
        return NextResponse.json({ error: 'Choose between 2 and 100 unique friends.' }, { status: 400 });
      }
      if (body.memberIds.includes(user.id)) return NextResponse.json({ error: 'You are added to the group automatically.' }, { status: 400 });
      const { data, error } = await supabase.rpc('create_group_conversation', { p_title: body.title.trim(), p_member_ids: body.memberIds });
      if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Group conversation could not be created. Check the selected members.') }, { status: 400 });
      return NextResponse.json({ conversationId: data }, { status: 201 });
    }

    return NextResponse.json({ error: 'A recipient or valid group member list is required.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Conversation could not be created. Check your connection and try again.' }, { status: 500 });
  }
}
