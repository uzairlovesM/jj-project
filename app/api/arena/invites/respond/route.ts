import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RESPONSE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
} as const;

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const [body, userResult] = await Promise.all([request.json().catch(() => ({})), supabase.auth.getUser()]);
    const user = userResult.data?.user;
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: RESPONSE_HEADERS });
    }

    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    const decision = body.decision === 'accepted' ? 'accepted' : 'rejected';
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      return NextResponse.json({ error: 'Invalid room code.' }, { status: 400, headers: RESPONSE_HEADERS });
    }

    const { data: room } = await supabase
      .from('nexora_game_rooms')
      .select('id,host_id,status')
      .eq('code', code)
      .maybeSingle();

    if (!room) {
      return NextResponse.json({ ok: true, status: 'expired' }, { headers: RESPONSE_HEADERS });
    }

    await supabase.from('nexora_game_invites').upsert(
      {
        room_id: room.id,
        sender_id: room.host_id,
        recipient_id: user.id,
        status: room.status === 'waiting' ? decision : 'expired',
      },
      { onConflict: 'room_id,recipient_id' },
    );

    return NextResponse.json({ ok: true, decision }, { headers: RESPONSE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Could not record response.' }, { status: 500, headers: RESPONSE_HEADERS });
  }
}
