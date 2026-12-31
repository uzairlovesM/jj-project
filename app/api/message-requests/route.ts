import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const { requestId, action } = await request.json();
    if (!UUID.test(String(requestId ?? '')) || !['accept', 'decline'].includes(action)) {
      return NextResponse.json({ error: 'Choose a valid message request and action.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const supabase = await createSupabaseServerClient();
    const actor = await resolveNexoraActor(supabase);
    if (actor.status === 'firebase_unlinked') {
      return NextResponse.json(
        { error: 'Link your Firebase account to your Nexora profile in Settings first.', code: 'PROFILE_NOT_LINKED' },
        { status: 409, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }
    if (actor.status !== 'authenticated') {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const { userId, db, isAdminClient } = actor;

    if (action === 'accept') {
      if (isAdminClient) {
        const { data: reqRow, error: reqErr } = await db
          .from('nexora_message_requests')
          .select('id,sender_id,recipient_id,initial_message,status')
          .eq('id', requestId)
          .eq('recipient_id', userId)
          .eq('status', 'pending')
          .maybeSingle();
        if (reqErr || !reqRow) {
          return NextResponse.json({ error: 'Request not found or no longer available.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
        }
        const { error: updErr } = await db
          .from('nexora_message_requests')
          .update({ status: 'accepted' })
          .eq('id', reqRow.id)
          .eq('recipient_id', userId)
          .eq('status', 'pending');
        if (updErr) {
          return NextResponse.json({ error: 'Request not found or no longer available.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
        }
        const { data: conv, error: convErr } = await db
          .from('nexora_conversations')
          .insert({ conversation_type: 'direct', created_by: reqRow.sender_id })
          .select('id')
          .single();
        if (convErr || !conv) {
          return NextResponse.json({ error: toPublicErrorMessage(convErr, 'Conversation could not be opened.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
        }
        await db.from('nexora_conversation_members').insert([
          { conversation_id: conv.id, profile_id: reqRow.sender_id, role: 'member' },
          { conversation_id: conv.id, profile_id: userId, role: 'member' },
        ]);
        if (reqRow.initial_message) {
          await db.from('nexora_messages').insert({
            conversation_id: conv.id,
            sender_id: reqRow.sender_id,
            body: reqRow.initial_message,
            message_type: 'text',
          });
        }
        return NextResponse.json({ conversationId: conv.id }, { headers: PRIVATE_NO_STORE_HEADERS });
      }

      const { data, error } = await supabase.rpc('accept_message_request', { p_request_id: requestId });
      if (error) {
        return NextResponse.json({ error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      }
      return NextResponse.json({ conversationId: data }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (action === 'decline') {
      const { data, error } = await db
        .from('nexora_message_requests')
        .update({ status: 'declined' })
        .eq('id', requestId)
        .eq('recipient_id', userId)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();
      if (error || !data) {
        return NextResponse.json({ error: 'Request not found or no longer available.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      }
      return NextResponse.json({ declined: true }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.') : 'Message request could not be updated.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
}
