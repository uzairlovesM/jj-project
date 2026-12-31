import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { applyC4Move, createInitialC4State, type C4State } from '@/lib/arena/connect4';
import { applyChessOnlineMove, createInitialChessState, type ChessOnlineState } from '@/lib/arena/chess';
import { applyLudoMove, applyLudoRoll, createInitialLudoState, type LudoColor, type LudoOnlineState } from '@/lib/arena/ludo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RESPONSE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
} as const;

type RoomRow = {
  id: string;
  code: string;
  game_type: string;
  visibility: string;
  host_id: string;
  guest_id: string | null;
  turn_profile_id: string | null;
  winner_id: string | null;
  status: string;
  state: unknown;
  last_move_at: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
};

const SELECT_FIELDS =
  'id,code,game_type,visibility,host_id,guest_id,turn_profile_id,winner_id,status,state,last_move_at,expires_at,created_at,updated_at';

async function hydrateRoom(db: SupabaseClient, room: RoomRow, userId: string) {
  const ids = [room.host_id, room.guest_id].filter(Boolean) as string[];
  const { data: profiles } = ids.length
    ? await db.from('nexora_profiles').select('id,display_name,username').in('id', ids)
    : { data: [] as { id: string; display_name: string; username: string }[] };
  const map = new Map((profiles ?? []).map((p) => [p.id, p]));
  const role = room.host_id === userId ? 'host' : room.guest_id === userId ? 'guest' : 'spectator';

  return {
    ...room,
    host: map.get(room.host_id) ?? { id: room.host_id, display_name: 'Host', username: 'player1' },
    guest: room.guest_id ? (map.get(room.guest_id) ?? { id: room.guest_id, display_name: 'Challenger', username: 'player2' }) : null,
    role,
    isExpired: new Date(room.expires_at).getTime() < Date.now(),
  };
}

export async function GET(_request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code: rawCode } = await context.params;
    const code = rawCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      return NextResponse.json({ error: 'Invalid room code. Use 6 letters or numbers.' }, { status: 400, headers: RESPONSE_HEADERS });
    }

    const supabase = await createSupabaseServerClient();
    const actor = await resolveNexoraActor(supabase);
    if (actor.status === 'firebase_unlinked') {
      return NextResponse.json(
        { error: 'Link your Firebase account to your Nexora profile in Settings first.', code: 'PROFILE_NOT_LINKED' },
        { status: 409, headers: RESPONSE_HEADERS },
      );
    }
    if (actor.status !== 'authenticated') {
      return NextResponse.json({ error: 'Sign in to view this match.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const { data: room, error } = await db
      .from('nexora_game_rooms')
      .select(SELECT_FIELDS)
      .eq('code', code)
      .maybeSingle();

    if (error || !room) {
      return NextResponse.json({ error: `Room ${code} was not found.` }, { status: 404, headers: RESPONSE_HEADERS });
    }

    const hydrated = await hydrateRoom(db, room as RoomRow, userId);
    return NextResponse.json({ room: hydrated }, { headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Could not load match room.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code: rawCode } = await context.params;
    const code = rawCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      return NextResponse.json({ error: 'Invalid room code.' }, { status: 400, headers: RESPONSE_HEADERS });
    }

    const supabase = await createSupabaseServerClient();
    const [body, actor] = await Promise.all([request.json().catch(() => ({})), resolveNexoraActor(supabase)]);
    if (actor.status === 'firebase_unlinked') {
      return NextResponse.json(
        { error: 'Link your Firebase account to your Nexora profile in Settings first.', code: 'PROFILE_NOT_LINKED' },
        { status: 409, headers: RESPONSE_HEADERS },
      );
    }
    if (actor.status !== 'authenticated') {
      return NextResponse.json({ error: 'Sign in to play.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const action = typeof body.action === 'string' ? body.action : '';
    const { data: room, error } = await db
      .from('nexora_game_rooms')
      .select(SELECT_FIELDS)
      .eq('code', code)
      .maybeSingle();

    if (error || !room) {
      return NextResponse.json({ error: `Room ${code} was not found.` }, { status: 404, headers: RESPONSE_HEADERS });
    }

    const nowIso = new Date().toISOString();

    if (action === 'join') {
      if (room.host_id === userId || room.guest_id === userId) {
        return NextResponse.json({ room: await hydrateRoom(db, room as RoomRow, userId) }, { headers: RESPONSE_HEADERS });
      }
      if (new Date(room.expires_at).getTime() < Date.now()) {
        return NextResponse.json({ error: 'This match invite has expired.' }, { status: 410, headers: RESPONSE_HEADERS });
      }
      if (room.status !== 'waiting' || room.guest_id) {
        return NextResponse.json({ error: 'Another player already joined this match.' }, { status: 409, headers: RESPONSE_HEADERS });
      }

      const { data: updated, error: joinError } = await db
        .from('nexora_game_rooms')
        .update({
          guest_id: userId,
          status: 'playing',
          turn_profile_id: room.host_id,
          last_move_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', room.id)
        .eq('status', 'waiting')
        .is('guest_id', null)
        .select(SELECT_FIELDS)
        .maybeSingle();

      if (joinError || !updated) {
        return NextResponse.json({ error: 'Another player just claimed this seat.' }, { status: 409, headers: RESPONSE_HEADERS });
      }
      return NextResponse.json({ room: await hydrateRoom(db, updated as RoomRow, userId) }, { headers: RESPONSE_HEADERS });
    }

    if (action === 'roll' && room.game_type === 'ludo') {
      if (room.status !== 'playing') {
        return NextResponse.json({ error: 'Match is not active.' }, { status: 409, headers: RESPONSE_HEADERS });
      }
      if (room.host_id !== userId && room.guest_id !== userId) {
        return NextResponse.json({ error: 'Spectators cannot roll dice.' }, { status: 403, headers: RESPONSE_HEADERS });
      }
      if (room.turn_profile_id !== userId) {
        return NextResponse.json({ error: 'Wait for your opponent’s roll.' }, { status: 409, headers: RESPONSE_HEADERS });
      }

      const myColor: LudoColor = room.host_id === userId ? 'red' : 'yellow';
      const rollRes = applyLudoRoll(room.state as LudoOnlineState, myColor);
      if (!rollRes.ok) {
        return NextResponse.json({ error: rollRes.error }, { status: 400, headers: RESPONSE_HEADERS });
      }

      const nextTurn = rollRes.keptTurn ? userId : room.host_id === userId ? room.guest_id : room.host_id;
      const { data: updated, error: rollError } = await db
        .from('nexora_game_rooms')
        .update({
          state: rollRes.state,
          turn_profile_id: nextTurn,
          last_move_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', room.id)
        .eq('status', 'playing')
        .eq('turn_profile_id', userId)
        .select(SELECT_FIELDS)
        .maybeSingle();

      if (rollError || !updated) {
        return NextResponse.json({ error: 'Roll could not be saved. Syncing board…' }, { status: 409, headers: RESPONSE_HEADERS });
      }
      return NextResponse.json({ room: await hydrateRoom(db, updated as RoomRow, userId) }, { headers: RESPONSE_HEADERS });
    }

    if (action === 'move') {
      if (room.status !== 'playing') {
        return NextResponse.json({ error: 'Match is not active.' }, { status: 409, headers: RESPONSE_HEADERS });
      }
      if (room.host_id !== userId && room.guest_id !== userId) {
        return NextResponse.json({ error: 'Spectators cannot make moves.' }, { status: 403, headers: RESPONSE_HEADERS });
      }
      if (room.turn_profile_id !== userId) {
        return NextResponse.json({ error: 'Wait for your opponent’s move.' }, { status: 409, headers: RESPONSE_HEADERS });
      }

      if (room.game_type === 'ludo') {
        const myColor: LudoColor = room.host_id === userId ? 'red' : 'yellow';
        const tokenIdx = Number(body.tokenIdx);
        const moveRes = applyLudoMove(room.state as LudoOnlineState, myColor, tokenIdx);
        if (!moveRes.ok) {
          return NextResponse.json({ error: moveRes.error }, { status: 400, headers: RESPONSE_HEADERS });
        }

        const nextStatus = moveRes.state.winner ? 'finished' : 'playing';
        const nextWinnerId = moveRes.state.winner === 'red' ? room.host_id : moveRes.state.winner === 'yellow' ? room.guest_id : null;
        const nextTurn =
          nextStatus === 'finished'
            ? null
            : moveRes.keptTurn
              ? userId
              : room.host_id === userId
                ? room.guest_id
                : room.host_id;

        const { data: updated, error: moveError } = await db
          .from('nexora_game_rooms')
          .update({
            state: moveRes.state,
            turn_profile_id: nextTurn,
            winner_id: nextWinnerId,
            status: nextStatus,
            last_move_at: nowIso,
            updated_at: nowIso,
          })
          .eq('id', room.id)
          .eq('status', 'playing')
          .eq('turn_profile_id', userId)
          .select(SELECT_FIELDS)
          .maybeSingle();

        if (moveError || !updated) {
          return NextResponse.json({ error: 'Move could not be saved. Syncing board…' }, { status: 409, headers: RESPONSE_HEADERS });
        }
        return NextResponse.json(
          { room: await hydrateRoom(db, updated as RoomRow, userId), eventType: moveRes.eventType },
          { headers: RESPONSE_HEADERS },
        );
      }

      if (room.game_type === 'chess') {
        const myColor: 'w' | 'b' = room.host_id === userId ? 'w' : 'b';
        const moveRes = applyChessOnlineMove(room.state as ChessOnlineState, myColor, {
          from: String(body.from ?? ''),
          to: String(body.to ?? ''),
          promotion: typeof body.promotion === 'string' ? body.promotion : 'q',
        });
        if (!moveRes.ok) {
          return NextResponse.json({ error: moveRes.error }, { status: 400, headers: RESPONSE_HEADERS });
        }

        const nextStatus = moveRes.state.winner ? 'finished' : 'playing';
        const nextWinnerId =
          moveRes.state.winner === 'w' ? room.host_id : moveRes.state.winner === 'b' ? room.guest_id : null;
        const nextTurn = nextStatus === 'finished' ? null : myColor === 'w' ? room.guest_id : room.host_id;

        const { data: updated, error: moveError } = await db
          .from('nexora_game_rooms')
          .update({
            state: moveRes.state,
            turn_profile_id: nextTurn,
            winner_id: nextWinnerId,
            status: nextStatus,
            last_move_at: nowIso,
            updated_at: nowIso,
          })
          .eq('id', room.id)
          .eq('status', 'playing')
          .eq('turn_profile_id', userId)
          .select(SELECT_FIELDS)
          .maybeSingle();

        if (moveError || !updated) {
          return NextResponse.json({ error: 'Move could not be saved. Syncing board…' }, { status: 409, headers: RESPONSE_HEADERS });
        }
        return NextResponse.json(
          { room: await hydrateRoom(db, updated as RoomRow, userId), isCapture: moveRes.isCapture, inCheck: moveRes.inCheck },
          { headers: RESPONSE_HEADERS },
        );
      }

      const col = Number(body.col);
      const playerNum: 1 | 2 = room.host_id === userId ? 1 : 2;
      const moveRes = applyC4Move(room.state as C4State, col, playerNum);
      if (!moveRes.ok) {
        return NextResponse.json({ error: moveRes.error }, { status: 400, headers: RESPONSE_HEADERS });
      }

      const nextStatus = moveRes.state.winner !== null ? 'finished' : 'playing';
      const nextWinnerId =
        moveRes.state.winner === 1
          ? room.host_id
          : moveRes.state.winner === 2
            ? room.guest_id
            : null;
      const nextTurn =
        nextStatus === 'finished' ? null : playerNum === 1 ? room.guest_id : room.host_id;

      const { data: updated, error: moveError } = await db
        .from('nexora_game_rooms')
        .update({
          state: moveRes.state,
          turn_profile_id: nextTurn,
          winner_id: nextWinnerId,
          status: nextStatus,
          last_move_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', room.id)
        .eq('status', 'playing')
        .eq('turn_profile_id', userId)
        .select(SELECT_FIELDS)
        .maybeSingle();

      if (moveError || !updated) {
        return NextResponse.json({ error: 'Move could not be saved. Syncing board…' }, { status: 409, headers: RESPONSE_HEADERS });
      }
      return NextResponse.json({ room: await hydrateRoom(db, updated as RoomRow, userId) }, { headers: RESPONSE_HEADERS });
    }

    if (action === 'rematch') {
      if (room.host_id !== userId && room.guest_id !== userId) {
        return NextResponse.json({ error: 'Only match players can start a rematch.' }, { status: 403, headers: RESPONSE_HEADERS });
      }
      if (room.status === 'playing') {
        return NextResponse.json({ error: 'Finish the current match before starting a rematch.' }, { status: 409, headers: RESPONSE_HEADERS });
      }
      const nextState =
        room.game_type === 'chess'
          ? createInitialChessState()
          : room.game_type === 'ludo'
            ? createInitialLudoState(['red', 'yellow'])
            : createInitialC4State();
      const nextStarter =
        room.game_type === 'chess' || room.game_type === 'ludo'
          ? room.host_id
          : room.winner_id === room.host_id && room.guest_id
            ? room.guest_id
            : room.host_id;

      const { data: updated } = await db
        .from('nexora_game_rooms')
        .update({
          state: nextState,
          status: room.guest_id ? 'playing' : 'waiting',
          turn_profile_id: nextStarter,
          winner_id: null,
          last_move_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', room.id)
        .select(SELECT_FIELDS)
        .maybeSingle();
      if (!updated) {
        return NextResponse.json({ error: 'Rematch failed.' }, { status: 409, headers: RESPONSE_HEADERS });
      }
      return NextResponse.json({ room: await hydrateRoom(db, updated as RoomRow, userId) }, { headers: RESPONSE_HEADERS });
    }

    if (action === 'cancel') {
      if (room.host_id !== userId && room.guest_id !== userId) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: RESPONSE_HEADERS });
      }
      if (room.status === 'finished') {
        return NextResponse.json({ error: 'Finished matches cannot be cancelled.' }, { status: 409, headers: RESPONSE_HEADERS });
      }
      const { data: updated } = await db
        .from('nexora_game_rooms')
        .update({ status: 'cancelled', updated_at: nowIso })
        .eq('id', room.id)
        .select(SELECT_FIELDS)
        .maybeSingle();
      return NextResponse.json(
        { room: updated ? await hydrateRoom(db, updated as RoomRow, userId) : null },
        { headers: RESPONSE_HEADERS },
      );
    }

    if (action === 'claim_timeout') {
      if (room.status !== 'playing' || !room.last_move_at) {
        return NextResponse.json({ error: 'No active turn timeout.' }, { status: 400, headers: RESPONSE_HEADERS });
      }
      if (room.turn_profile_id === userId || (room.host_id !== userId && room.guest_id !== userId)) {
        return NextResponse.json({ error: 'Cannot claim timeout right now.' }, { status: 403, headers: RESPONSE_HEADERS });
      }
      const elapsedMs = Date.now() - new Date(room.last_move_at).getTime();
      const timeoutMs = room.game_type === 'chess' ? 120_000 : room.game_type === 'ludo' ? 60_000 : 45_000;
      if (elapsedMs < timeoutMs) {
        return NextResponse.json({ error: 'Give your opponent a few more seconds.' }, { status: 409, headers: RESPONSE_HEADERS });
      }
      const { data: updated } = await db
        .from('nexora_game_rooms')
        .update({ status: 'finished', winner_id: userId, turn_profile_id: null, updated_at: nowIso })
        .eq('id', room.id)
        .eq('status', 'playing')
        .select(SELECT_FIELDS)
        .maybeSingle();
      return NextResponse.json(
        { room: updated ? await hydrateRoom(db, updated as RoomRow, userId) : null },
        { headers: RESPONSE_HEADERS },
      );
    }

    return NextResponse.json({ error: 'Unsupported match action.' }, { status: 400, headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Match action failed. Please retry.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}
