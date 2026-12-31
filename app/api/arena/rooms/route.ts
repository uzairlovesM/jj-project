import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient, resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { checkRateLimit } from '@/lib/api-utils';
import { createInitialC4State, generateRoomCode } from '@/lib/arena/connect4';
import { createInitialChessState } from '@/lib/arena/chess';
import { createInitialLudoState } from '@/lib/arena/ludo';
import { sendWebPushTickle } from '@/lib/web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RESPONSE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
} as const;

type ArenaGameType = 'connect4' | 'chess' | 'ludo';

function parseGameType(raw: unknown): ArenaGameType {
  if (raw === 'chess') return 'chess';
  if (raw === 'ludo') return 'ludo';
  return 'connect4';
}

function createInitialStateForGame(gameType: ArenaGameType) {
  if (gameType === 'chess') return createInitialChessState();
  if (gameType === 'ludo') return createInitialLudoState(['red', 'yellow']);
  return createInitialC4State();
}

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
      return NextResponse.json({ error: 'Sign in to access Nexora Arena.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const nowIso = new Date().toISOString();
    const [publicRoomsResult, myWinsResult, wordSolvesResult] = await Promise.all([
      db
        .from('nexora_game_rooms')
        .select('id,code,game_type,visibility,host_id,status,created_at,expires_at')
        .eq('visibility', 'public')
        .eq('status', 'waiting')
        .is('guest_id', null)
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: false })
        .limit(18),
      db
        .from('nexora_game_rooms')
        .select('id', { count: 'exact', head: true })
        .eq('winner_id', userId),
      db
        .from('nexora_word_race_scores')
        .select('id', { count: 'exact', head: true })
        .eq('profile_id', userId)
        .eq('solved', true),
    ]);

    const rooms = publicRoomsResult.data ?? [];
    const hostIds = [...new Set(rooms.map((r) => r.host_id))];
    const { data: hosts } = hostIds.length
      ? await db.from('nexora_profiles').select('id,display_name,username').in('id', hostIds)
      : { data: [] as { id: string; display_name: string; username: string }[] };
    const hostMap = new Map((hosts ?? []).map((h) => [h.id, h]));

    return NextResponse.json(
      {
        rooms: rooms.map((r) => ({
          ...r,
          host: hostMap.get(r.host_id) ?? null,
          isMine: r.host_id === userId,
        })),
        stats: {
          connect4Wins: myWinsResult.count ?? 0,
          wordRaceSolves: wordSolvesResult.count ?? 0,
        },
      },
      { headers: RESPONSE_HEADERS },
    );
  } catch {
    return NextResponse.json({ error: 'Arena lobby could not be loaded.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}

async function broadcastPublicMatchPush(hostId: string) {
  const admin = createSupabaseAdminClient();
  if (!admin) return;

  try {
    const { data: subs } = await admin
      .from('nexora_push_subscriptions')
      .select('id,endpoint,profile_id')
      .neq('profile_id', hostId)
      .limit(20);
    if (!subs?.length) return;

    const results = await Promise.allSettled(subs.map((s) => sendWebPushTickle(s.endpoint)));
    const expiredIds = subs
      .filter((_, idx) => {
        const res = results[idx];
        return res.status === 'fulfilled' && res.value.gone;
      })
      .map((s) => s.id);
    if (expiredIds.length) {
      await admin.from('nexora_push_subscriptions').delete().in('id', expiredIds);
    }
  } catch {
    // Non-fatal: lobby matchmaking continues regardless of push delivery
  }
}

export async function POST(request: Request) {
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
      return NextResponse.json({ error: 'Sign in to create or join a match.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const rate = checkRateLimit(`arena-rooms:${userId}`, 12, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many room requests. Wait a moment.' }, { status: 429, headers: RESPONSE_HEADERS });
    }
    const mode = body.mode === 'quick_join' ? 'quick_join' : 'create';
    const visibility = body.visibility === 'public' || mode === 'quick_join' ? 'public' : 'private';
    const gameType = parseGameType(body.gameType);

    if (mode === 'quick_join') {
      const nowIso = new Date().toISOString();
      const { data: candidates } = await db
        .from('nexora_game_rooms')
        .select('id,code,host_id,game_type')
        .eq('game_type', gameType)
        .eq('visibility', 'public')
        .eq('status', 'waiting')
        .is('guest_id', null)
        .neq('host_id', userId)
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: true })
        .limit(5);

      for (const candidate of candidates ?? []) {
        const { data: claimed } = await db
          .from('nexora_game_rooms')
          .update({
            guest_id: userId,
            status: 'playing',
            turn_profile_id: candidate.host_id,
            last_move_at: nowIso,
            updated_at: nowIso,
          })
          .eq('id', candidate.id)
          .eq('status', 'waiting')
          .is('guest_id', null)
          .select('code,status,visibility,game_type')
          .maybeSingle();

        if (claimed) {
          return NextResponse.json(
            { matched: true, role: 'guest', room: claimed },
            { status: 200, headers: RESPONSE_HEADERS },
          );
        }
      }
    }

    const initialState = createInitialStateForGame(gameType);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = generateRoomCode();
      const { data: created, error } = await db
        .from('nexora_game_rooms')
        .insert({
          code,
          game_type: gameType,
          visibility,
          host_id: userId,
          turn_profile_id: userId,
          status: 'waiting',
          state: initialState,
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        })
        .select('id,code,status,visibility,game_type,expires_at')
        .single();

      if (!error && created) {
        if (visibility === 'public') {
          void broadcastPublicMatchPush(userId);
        }
        return NextResponse.json(
          { matched: false, role: 'host', room: created },
          { status: 201, headers: RESPONSE_HEADERS },
        );
      }
    }

    return NextResponse.json({ error: 'Could not create match room. Please retry.' }, { status: 500, headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Arena request failed. Please retry.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}
