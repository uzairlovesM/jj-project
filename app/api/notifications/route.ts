import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { isValidUuid } from '@/lib/api-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RESPONSE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
} as const;

type ActorSummary = { id: string; display_name: string; username: string };

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const actor = await resolveNexoraActor(supabase);
    if (actor.status === 'firebase_unlinked') {
      return NextResponse.json(
        { error: 'Link your Firebase account to your Nexora profile in Settings first.', code: 'PROFILE_NOT_LINKED' },
        { status: 409, headers: RESPONSE_HEADERS },
      );
    }
    if (actor.status !== 'authenticated') {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const { data, error } = await db
      .from('nexora_notifications')
      .select('id,actor_id,notification_type,entity_id,payload,read_at,created_at')
      .eq('recipient_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json(
        { error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') },
        { status: 400, headers: RESPONSE_HEADERS },
      );
    }

    const rows = data ?? [];
    const actorIds = [...new Set(rows.map((item) => item.actor_id).filter(Boolean))] as string[];
    const { data: actors } = actorIds.length
      ? await db.from('nexora_profiles').select('id,display_name,username').in('id', actorIds)
      : { data: [] as ActorSummary[] };

    const actorMap = new Map((actors ?? []).map((item) => [item.id, item]));

    return NextResponse.json(
      {
        notifications: rows.map((item) => ({
          ...item,
          actor: item.actor_id ? (actorMap.get(item.actor_id) ?? null) : null,
        })),
      },
      { headers: RESPONSE_HEADERS },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.')
            : 'Notifications could not be loaded.',
      },
      { status: 500, headers: RESPONSE_HEADERS },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const [body, actor] = await Promise.all([request.json().catch(() => ({})), resolveNexoraActor(supabase)]);
    if (actor.status === 'firebase_unlinked') {
      return NextResponse.json(
        { error: 'Link your Firebase account to your Nexora profile in Settings first.', code: 'PROFILE_NOT_LINKED' },
        { status: 409, headers: RESPONSE_HEADERS },
      );
    }
    if (actor.status !== 'authenticated') {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const id = typeof body.id === 'string' ? body.id : '';
    if (id !== 'all' && !isValidUuid(id)) {
      return NextResponse.json({ error: 'Invalid notification ID.' }, { status: 400, headers: RESPONSE_HEADERS });
    }
    const nowIso = new Date().toISOString();

    const query =
      id === 'all'
        ? db.from('nexora_notifications').update({ read_at: nowIso }).eq('recipient_id', userId).is('read_at', null)
        : db.from('nexora_notifications').update({ read_at: nowIso }).eq('id', id).eq('recipient_id', userId);

    const { error } = await query;
    if (error) {
      return NextResponse.json(
        { error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') },
        { status: 400, headers: RESPONSE_HEADERS },
      );
    }

    return NextResponse.json({ read: true, scope: id === 'all' ? 'all' : 'single' }, { headers: RESPONSE_HEADERS });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.')
            : 'Notification could not be updated.',
      },
      { status: 500, headers: RESPONSE_HEADERS },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const actor = await resolveNexoraActor(supabase);
    if (actor.status === 'firebase_unlinked') {
      return NextResponse.json(
        { error: 'Link your Firebase account to your Nexora profile in Settings first.', code: 'PROFILE_NOT_LINKED' },
        { status: 409, headers: RESPONSE_HEADERS },
      );
    }
    if (actor.status !== 'authenticated') {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id') || '';
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'Valid notification ID is required.' }, { status: 400, headers: RESPONSE_HEADERS });
    }

    const { error } = await db.from('nexora_notifications').delete().eq('id', id).eq('recipient_id', userId);
    if (error) {
      return NextResponse.json(
        { error: toPublicErrorMessage(error, 'Notification could not be removed.') },
        { status: 400, headers: RESPONSE_HEADERS },
      );
    }

    return NextResponse.json({ deleted: true }, { headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Notification could not be removed.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}
