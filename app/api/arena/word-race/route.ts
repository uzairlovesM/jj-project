import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { checkRateLimit } from '@/lib/api-utils';
import {
  buildWordShareGrid,
  evaluateWordGuess,
  getDailyWordForDate,
  getUtcDayKey,
  MAX_WORD_ATTEMPTS,
  WORD_LENGTH,
  type LetterStatus,
} from '@/lib/arena/word-race';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RESPONSE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
} as const;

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
      return NextResponse.json({ error: 'Sign in to play Daily Word Race.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const dayKey = getUtcDayKey();
    const [mineResult, boardResult] = await Promise.all([
      db
        .from('nexora_word_race_scores')
        .select('guesses,evaluations,attempts,solved,finished,duration_ms,started_at,completed_at')
        .eq('profile_id', userId)
        .eq('day_key', dayKey)
        .maybeSingle(),
      db
        .from('nexora_word_race_scores')
        .select('profile_id,attempts,solved,duration_ms,completed_at')
        .eq('day_key', dayKey)
        .eq('solved', true)
        .order('attempts', { ascending: true })
        .order('duration_ms', { ascending: true })
        .limit(15),
    ]);

    const board = boardResult.data ?? [];
    const profileIds = [...new Set(board.map((b) => b.profile_id))];
    const { data: profiles } = profileIds.length
      ? await db.from('nexora_profiles').select('id,display_name,username').in('id', profileIds)
      : { data: [] as { id: string; display_name: string; username: string }[] };
    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

    const mine = mineResult.data;
    const targetWord = mine?.finished && !mine.solved ? getDailyWordForDate(dayKey) : null;

    return NextResponse.json(
      {
        dayKey,
        state: mine
          ? {
              guesses: mine.guesses ?? [],
              evaluations: mine.evaluations ?? [],
              attempts: mine.attempts ?? 0,
              solved: Boolean(mine.solved),
              finished: Boolean(mine.finished),
              durationMs: mine.duration_ms ?? 0,
              revealWord: targetWord,
              shareGrid: mine.finished ? buildWordShareGrid((mine.evaluations ?? []) as LetterStatus[][]) : '',
            }
          : {
              guesses: [],
              evaluations: [],
              attempts: 0,
              solved: false,
              finished: false,
              durationMs: 0,
              revealWord: null,
              shareGrid: '',
            },
        leaderboard: board.map((entry, idx) => ({
          rank: idx + 1,
          attempts: entry.attempts,
          durationMs: entry.duration_ms,
          isMe: entry.profile_id === userId,
          player: profileMap.get(entry.profile_id) ?? { display_name: 'Player', username: 'player' },
        })),
      },
      { headers: RESPONSE_HEADERS },
    );
  } catch {
    return NextResponse.json({ error: 'Could not load Daily Word Race.' }, { status: 500, headers: RESPONSE_HEADERS });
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
      return NextResponse.json({ error: 'Sign in to submit a guess.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const rate = checkRateLimit(`word-race:${userId}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many guesses. Wait a moment.' }, { status: 429, headers: RESPONSE_HEADERS });
    }
    const guess = typeof body.guess === 'string' ? body.guess.trim().toUpperCase() : '';
    if (!/^[A-Z]{5}$/.test(guess) || guess.length !== WORD_LENGTH) {
      return NextResponse.json({ error: 'Enter exactly 5 letters (A–Z).' }, { status: 400, headers: RESPONSE_HEADERS });
    }

    const dayKey = getUtcDayKey();
    const targetWord = getDailyWordForDate(dayKey);

    const { data: existing } = await db
      .from('nexora_word_race_scores')
      .select('id,guesses,evaluations,attempts,solved,finished,started_at')
      .eq('profile_id', userId)
      .eq('day_key', dayKey)
      .maybeSingle();

    if (existing?.finished) {
      return NextResponse.json({ error: 'You already finished today’s Word Race!' }, { status: 409, headers: RESPONSE_HEADERS });
    }

    const prevGuesses = Array.isArray(existing?.guesses) ? (existing.guesses as string[]) : [];
    const prevEvals = Array.isArray(existing?.evaluations) ? (existing.evaluations as LetterStatus[][]) : [];

    const evaluation = evaluateWordGuess(guess, targetWord);
    const guesses = [...prevGuesses, guess];
    const evaluations = [...prevEvals, evaluation];
    const attempts = guesses.length;
    const solved = guess === targetWord;
    const finished = solved || attempts >= MAX_WORD_ATTEMPTS;

    const startedAtMs = existing?.started_at ? new Date(existing.started_at).getTime() : Date.now();
    const durationMs = Math.max(500, Date.now() - startedAtMs);

    const { error } = await db.from('nexora_word_race_scores').upsert(
      {
        profile_id: userId,
        day_key: dayKey,
        guesses,
        evaluations,
        attempts,
        solved,
        finished,
        duration_ms: finished ? durationMs : 0,
        started_at: existing?.started_at ?? new Date().toISOString(),
        completed_at: finished ? new Date().toISOString() : null,
      },
      { onConflict: 'profile_id,day_key' },
    );

    if (error) {
      return NextResponse.json({ error: 'Could not save guess. Please retry.' }, { status: 400, headers: RESPONSE_HEADERS });
    }

    return NextResponse.json(
      {
        dayKey,
        guesses,
        evaluations,
        attempts,
        solved,
        finished,
        durationMs: finished ? durationMs : 0,
        revealWord: finished && !solved ? targetWord : null,
        shareGrid: finished ? buildWordShareGrid(evaluations) : '',
      },
      { headers: RESPONSE_HEADERS },
    );
  } catch {
    return NextResponse.json({ error: 'Guess could not be processed.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}
