import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';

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
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: RESPONSE_HEADERS });
    }
    const { userId, db } = actor;

    const todayKey = new Date().toISOString().slice(0, 10);

    // Parallel ultra-lean live counts — minimal bytes, zero stale cache
    const [unreadNotifs, pendingAttempts, latestCampaign, pendingRequests] = await Promise.all([
      db
        .from('nexora_notifications')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', userId)
        .is('read_at', null),
      db
        .from('nexora_campaign_attempts')
        .select('id,campaign_id', { count: 'exact' })
        .eq('participant_id', userId)
        .neq('status', 'completed')
        .limit(1),
      db
        .from('nexora_campaigns')
        .select('id,title,category')
        .eq('visibility', 'public')
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      db
        .from('nexora_friendships')
        .select('id', { count: 'exact', head: true })
        .eq('addressee_id', userId)
        .eq('status', 'pending'),
    ]);

    const unreadCount = unreadNotifs.count ?? 0;
    const activeAttempt = pendingAttempts.data?.[0] ?? null;
    const pendingFriendCount = pendingRequests.count ?? 0;
    const newest = latestCampaign.data ?? null;

    let title = 'Nexora Daily Pulse';
    let body = 'Ready for today’s challenge? Explore fresh public quizzes or launch your own campaign.';
    let url = '/community';

    if (activeAttempt) {
      title = 'Your challenge is still open';
      body = 'Finish your in-progress quiz attempt and lock in your score before the reveal.';
      url = `/campaigns/${activeAttempt.campaign_id}`;
    } else if (pendingFriendCount > 0) {
      title = `${pendingFriendCount} friend request${pendingFriendCount === 1 ? '' : 's'} waiting`;
      body = 'Accept your circle invites on Nexora and start private friend challenges.';
      url = '/friends';
    } else if (unreadCount > 0) {
      title = `${unreadCount} unread update${unreadCount === 1 ? '' : 's'} on Nexora`;
      body = 'Catch up on your latest notifications, results, and circle activity.';
      url = '/notifications';
    } else if (newest) {
      title = `New in ${newest.category}: ${newest.title}`;
      body = 'A fresh public quiz campaign just went live. Jump in and test your knowledge.';
      url = `/campaigns/${newest.id}`;
    }

    return NextResponse.json(
      {
        day: todayKey,
        tag: `nexora-daily-${todayKey}`,
        title,
        body,
        url,
        metrics: {
          unreadCount,
          pendingFriendCount,
          hasActiveAttempt: Boolean(activeAttempt),
        },
      },
      { status: 200, headers: RESPONSE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      { error: 'Daily pulse could not be loaded right now.' },
      { status: 500, headers: RESPONSE_HEADERS },
    );
  }
}
