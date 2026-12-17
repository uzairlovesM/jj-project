import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { checkRateLimit, isValidUuid, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export async function POST(request: Request) {
  try {
    const body = await parseJsonObject(request);
    if (!body) {
      return NextResponse.json({ error: 'Send a valid JSON payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });

    const rate = checkRateLimit(`conversations:${user.id}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many conversation requests. Please wait a moment and try again.' },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(rate.retryAfterSeconds) } },
      );
    }

    if (body.recipientId !== undefined) {
      if (!isValidUuid(body.recipientId)) return NextResponse.json({ error: 'Choose a valid recipient.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      if (body.recipientId === user.id) return NextResponse.json({ error: 'You cannot start a conversation with yourself.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      const initialMessage = body.initialMessage === undefined || body.initialMessage === null ? null : body.initialMessage;
      if (initialMessage !== null && (typeof initialMessage !== 'string' || initialMessage.trim().length < 1 || initialMessage.length > 2000)) {
        return NextResponse.json({ error: 'An initial message must be 1–2,000 characters.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      }
      const { data, error } = await supabase.rpc('open_direct_conversation', {
        p_recipient_id: body.recipientId,
        p_initial_message: initialMessage?.trim() ?? null,
      });
      if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Conversation could not be opened. Check the recipient and try again.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      return NextResponse.json({ conversationId: data.conversation_id, requestSent: data.request_sent === true }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (body.title !== undefined || body.memberIds !== undefined) {
      if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 80) return NextResponse.json({ error: 'Group name must be 1–80 characters.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      if (!Array.isArray(body.memberIds) || body.memberIds.length < 2 || body.memberIds.length > 100 || body.memberIds.some((id: unknown) => !isValidUuid(id)) || new Set(body.memberIds).size !== body.memberIds.length) {
        return NextResponse.json({ error: 'Choose between 2 and 100 unique friends.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      }
      if (body.memberIds.includes(user.id)) return NextResponse.json({ error: 'You are added to the group automatically.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      const { data, error } = await supabase.rpc('create_group_conversation', { p_title: body.title.trim(), p_member_ids: body.memberIds });
      if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Group conversation could not be created. Check the selected members.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      return NextResponse.json({ conversationId: data }, { status: 201, headers: PRIVATE_NO_STORE_HEADERS });
    }

    return NextResponse.json({ error: 'A recipient or valid group member list is required.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Conversation could not be created. Check your connection and try again.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
