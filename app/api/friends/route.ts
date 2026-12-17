import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { checkRateLimit, isValidUuid, parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

type ProfileSummary = { id: string; username: string; friend_id: string; display_name: string; bio: string | null };

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function addFriendFallback(userId: string, targetId: string) {
  const admin = getAdminClient();
  if (!admin) return { ok: false as const, error: 'You do not have permission to complete that action.' };

  const [blockRes, targetRes, existingRes] = await Promise.all([
    admin
      .from('nexora_blocks')
      .select('blocker_id')
      .or(`and(blocker_id.eq.${userId},blocked_id.eq.${targetId}),and(blocker_id.eq.${targetId},blocked_id.eq.${userId})`)
      .limit(1),
    admin
      .from('nexora_profiles')
      .select('id,profile_visibility,friend_request_policy')
      .eq('id', targetId)
      .maybeSingle(),
    admin
      .from('nexora_friendships')
      .select('id,status,requester_id,addressee_id')
      .or(`and(requester_id.eq.${userId},addressee_id.eq.${targetId}),and(requester_id.eq.${targetId},addressee_id.eq.${userId})`)
      .limit(1)
      .maybeSingle(),
  ]);

  if (blockRes.data && blockRes.data.length > 0) {
    return { ok: false as const, error: 'Cannot connect with this profile.' };
  }
  if (targetRes.error || !targetRes.data) {
    return { ok: false as const, error: 'Profile not found.' };
  }

  const target = targetRes.data;
  const existing = existingRes.data;
  const instant = target.profile_visibility === 'public' && target.friend_request_policy === 'everyone';
  const nextStatus = instant ? 'accepted' : 'pending';

  if (existing) {
    if (existing.status === 'accepted') {
      return { ok: true as const, requestId: existing.id, status: 'accepted' as const, instant: false };
    }
    if (existing.status === 'pending') {
      if (existing.addressee_id === userId) {
        await admin.from('nexora_friendships').update({ status: 'accepted' }).eq('id', existing.id);
        await admin.from('nexora_notifications').insert({
          recipient_id: targetId,
          actor_id: userId,
          notification_type: 'friend_accepted',
          entity_id: existing.id,
        });
        return { ok: true as const, requestId: existing.id, status: 'accepted' as const, instant: true };
      }
      return { ok: true as const, requestId: existing.id, status: 'pending' as const, instant: false };
    }

    const { data: updated, error: updateErr } = await admin
      .from('nexora_friendships')
      .update({ requester_id: userId, addressee_id: targetId, status: nextStatus })
      .eq('id', existing.id)
      .select('id')
      .single();
    if (updateErr || !updated) {
      return { ok: false as const, error: toPublicErrorMessage(updateErr, 'Could not send friend request.') };
    }
    await admin.from('nexora_notifications').insert({
      recipient_id: targetId,
      actor_id: userId,
      notification_type: instant ? 'friend_added' : 'friend_request',
      entity_id: updated.id,
    });
    return { ok: true as const, requestId: updated.id, status: nextStatus as 'accepted' | 'pending', instant };
  }

  const { data: inserted, error: insertErr } = await admin
    .from('nexora_friendships')
    .insert({ requester_id: userId, addressee_id: targetId, status: nextStatus })
    .select('id')
    .single();
  if (insertErr || !inserted) {
    return { ok: false as const, error: toPublicErrorMessage(insertErr, 'Could not send friend request.') };
  }
  await admin.from('nexora_notifications').insert({
    recipient_id: targetId,
    actor_id: userId,
    notification_type: instant ? 'friend_added' : 'friend_request',
    entity_id: inserted.id,
  });
  return { ok: true as const, requestId: inserted.id, status: nextStatus as 'accepted' | 'pending', instant };
}

export async function GET(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const q = (new URL(request.url).searchParams.get('q') ?? '').replace(/[^a-zA-Z0-9_ @-]/g, '').trim().slice(0, 80);
    let query = supabase
      .from('nexora_profiles')
      .select('id,username,friend_id,display_name,bio,avatar_file_id,profile_visibility,friend_request_policy')
      .neq('id', user.id)
      .eq('discoverable', true)
      .limit(20);

    const sharedCounts: Record<string, number> = {};
    if (q) {
      query = query.or(`username.ilike.%${q}%,friend_id.ilike.%${q}%,display_name.ilike.%${q}%`);
    } else {
      const mineResult = await supabase.from('nexora_profile_interests').select('interest').eq('profile_id', user.id);
      if (mineResult.error) {
        return NextResponse.json(
          { error: toPublicErrorMessage(mineResult.error, 'Friend suggestions could not be loaded.') },
          { status: 503, headers: PRIVATE_NO_STORE_HEADERS },
        );
      }
      const interests = (mineResult.data ?? []).map((item) => item.interest);
      if (interests.length) {
        const matchResult = await supabase
          .from('nexora_profile_interests')
          .select('profile_id,interest')
          .in('interest', interests)
          .neq('profile_id', user.id);
        if (matchResult.error) {
          return NextResponse.json(
            { error: toPublicErrorMessage(matchResult.error, 'Friend suggestions could not be loaded.') },
            { status: 503, headers: PRIVATE_NO_STORE_HEADERS },
          );
        }
        for (const item of matchResult.data ?? []) {
          sharedCounts[item.profile_id] = (sharedCounts[item.profile_id] ?? 0) + 1;
        }
        const ranked = Object.entries(sharedCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 20)
          .map(([id]) => id);
        if (ranked.length) query = query.in('id', ranked);
      }
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json(
        { error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    const profiles = (data ?? []).map((profile) => ({
      ...profile,
      sharedInterestCount: sharedCounts[profile.id] ?? 0,
      instantAdd: profile.profile_visibility === 'public' && profile.friend_request_policy === 'everyone',
    }));

    const [friendshipsResult, followersResult, requestsResult] = await Promise.all([
      supabase.from('nexora_friendships').select('*').or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`),
      supabase.from('nexora_followers').select('follower_id,followed_id').or(`follower_id.eq.${user.id},followed_id.eq.${user.id}`),
      supabase.from('nexora_friendships').select('*').eq('addressee_id', user.id).eq('status', 'pending'),
    ]);

    if (friendshipsResult.error || followersResult.error || requestsResult.error) {
      return NextResponse.json(
        { error: 'Your relationships could not be loaded. Please retry.' },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    const friendships = friendshipsResult.data;
    const followers = followersResult.data;
    const requests = requestsResult.data;
    const friendIds = (friendships ?? [])
      .filter((item) => item.status === 'accepted')
      .map((item) => (item.requester_id === user.id ? item.addressee_id : item.requester_id));

    const mutualCounts: Record<string, number> = {};
    if (friendIds.length && profiles.length) {
      const linkResult = await supabase
        .from('nexora_friendships')
        .select('requester_id,addressee_id')
        .eq('status', 'accepted')
        .or(`requester_id.in.(${friendIds.join(',')}),addressee_id.in.(${friendIds.join(',')})`);
      if (linkResult.error) {
        return NextResponse.json(
          { error: 'Mutual friend suggestions could not be loaded. Please retry.' },
          { status: 503, headers: PRIVATE_NO_STORE_HEADERS },
        );
      }
      for (const link of linkResult.data ?? []) {
        const candidate = profiles.some((profile) => profile.id === link.requester_id)
          ? link.requester_id
          : profiles.some((profile) => profile.id === link.addressee_id)
            ? link.addressee_id
            : null;
        if (candidate) {
          const other = link.requester_id === candidate ? link.addressee_id : link.requester_id;
          if (friendIds.includes(other)) mutualCounts[candidate] = (mutualCounts[candidate] ?? 0) + 1;
        }
      }
    }

    const enrichedProfiles = profiles.map((profile) => ({
      ...profile,
      mutualCount: mutualCounts[profile.id] ?? 0,
    }));

    const requestIds = (requests ?? []).map((item) => item.requester_id);
    const [friendProfilesResult, requesterProfilesResult] = await Promise.all([
      friendIds.length
        ? supabase.from('nexora_profiles').select('id,username,friend_id,display_name,bio').in('id', friendIds)
        : Promise.resolve({ data: [] as ProfileSummary[], error: null }),
      requestIds.length
        ? supabase.from('nexora_profiles').select('id,username,friend_id,display_name,bio').in('id', requestIds)
        : Promise.resolve({ data: [] as ProfileSummary[], error: null }),
    ]);

    if (friendProfilesResult.error || requesterProfilesResult.error) {
      return NextResponse.json(
        { error: 'Friend details could not be loaded. Please retry.' },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      {
        profiles: enrichedProfiles,
        friendships: friendships ?? [],
        followers: followers ?? [],
        requests: requests ?? [],
        friendProfiles: friendProfilesResult.data ?? [],
        requesterProfiles: requesterProfilesResult.data ?? [],
      },
      { headers: PRIVATE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.')
            : 'Friend data could not be loaded.',
      },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonObject(request);
    if (!body) return NextResponse.json({ error: 'Send a valid JSON payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const rate = checkRateLimit(`friends:${user.id}`, 40, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many friend actions. Please wait a moment and try again.' },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(rate.retryAfterSeconds) } },
      );
    }

    const targetActions = ['request', 'follow', 'unfollow', 'block'];
    if (typeof body.action === 'string' && targetActions.includes(body.action)) {
      if (!isValidUuid(body.targetId)) {
        return NextResponse.json({ error: 'Choose a valid profile.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      }
      if (body.targetId === user.id) {
        return NextResponse.json({ error: 'You cannot perform this action on your own profile.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
      }
    }
    if (typeof body.action === 'string' && ['accept', 'reject'].includes(body.action) && !isValidUuid(body.requestId)) {
      return NextResponse.json({ error: 'Choose a valid friend request.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    if (body.action === 'remove' && !isValidUuid(body.friendshipId)) {
      return NextResponse.json({ error: 'Choose a valid friendship.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (body.action === 'request') {
      const targetId = String(body.targetId);
      const { data, error } = await supabase.rpc('add_friend_smart', { p_target_id: targetId });
      if (error) {
        const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
        if (code === '42501' || code === 'PGRST202' || code === 'PGRST301' || code === '42883') {
          const fallback = await addFriendFallback(user.id, targetId);
          if (fallback.ok) {
            return NextResponse.json(
              { requestId: fallback.requestId, status: fallback.status, instant: fallback.instant },
              { headers: PRIVATE_NO_STORE_HEADERS },
            );
          }
          return NextResponse.json(
            { error: fallback.error },
            { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
          );
        }
        return NextResponse.json(
          { error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
        );
      }
      const result = (data ?? {}) as { id?: string; status?: string; instant?: boolean };
      return NextResponse.json(
        {
          requestId: result.id ?? null,
          status: result.status === 'accepted' ? 'accepted' : 'pending',
          instant: Boolean(result.instant),
        },
        { headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    if (body.action === 'accept' || body.action === 'reject') {
      const status = body.action === 'accept' ? 'accepted' : 'rejected';
      const { data, error } = await supabase
        .from('nexora_friendships')
        .update({ status })
        .eq('id', body.requestId)
        .eq('addressee_id', user.id)
        .eq('status', 'pending')
        .select('id,requester_id')
        .maybeSingle();

      if (error || !data) {
        return NextResponse.json(
          { error: 'Request not found or no longer available.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
        );
      }

      if (status === 'accepted' && data.requester_id) {
        const notifRes = await supabase.from('nexora_notifications').insert({
          recipient_id: data.requester_id,
          actor_id: user.id,
          notification_type: 'friend_accepted',
          entity_id: data.id,
        });
        if (notifRes.error) {
          const admin = getAdminClient();
          if (admin) {
            await admin.from('nexora_notifications').insert({
              recipient_id: data.requester_id,
              actor_id: user.id,
              notification_type: 'friend_accepted',
              entity_id: data.id,
            });
          }
        }
      }

      return NextResponse.json({ updated: true, status }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (body.action === 'remove') {
      const { error } = await supabase
        .from('nexora_friendships')
        .delete()
        .eq('id', body.friendshipId)
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
      if (error) {
        return NextResponse.json(
          { error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
        );
      }
      return NextResponse.json({ removed: true }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (body.action === 'follow') {
      const { error } = await supabase.from('nexora_followers').insert({ follower_id: user.id, followed_id: body.targetId });
      if (error) {
        return NextResponse.json(
          { error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
        );
      }
      return NextResponse.json({ followed: true }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (body.action === 'unfollow') {
      const { error } = await supabase.from('nexora_followers').delete().eq('follower_id', user.id).eq('followed_id', body.targetId);
      if (error) {
        return NextResponse.json(
          { error: toPublicErrorMessage(error, 'The request could not be completed. Please try again.') },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
        );
      }
      return NextResponse.json({ followed: false }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (body.action === 'block') {
      const { error } = await supabase.rpc('block_profile', { p_target_id: body.targetId });
      if (error) {
        return NextResponse.json(
          { error: toPublicErrorMessage(error, 'This profile could not be blocked. Please try again.') },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
        );
      }
      return NextResponse.json({ blocked: true }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? toPublicErrorMessage(error, 'The request could not be completed. Please try again.')
            : 'Action could not be completed.',
      },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }
}
