import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { toPublicErrorMessage } from '@/lib/contracts.mjs';
import { parseJsonObject, PRIVATE_NO_STORE_HEADERS } from '@/lib/api-utils';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });

    // Plain scalar queries only — avoids fragile nested PostgREST embed (PGRST200).
    const { data: groups, error } = await supabase
      .from('nexora_friend_groups')
      .select('id,name,created_at')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Friend lists could not be loaded.') }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });

    const groupRows = groups ?? [];
    const groupIds = groupRows.map((g) => g.id);
    const membersByGroup = new Map<string, { profile_id: string }[]>();
    if (groupIds.length) {
      const { data: members, error: membersError } = await supabase
        .from('nexora_friend_group_members')
        .select('group_id,profile_id')
        .in('group_id', groupIds);
      if (!membersError && members) {
        for (const m of members) {
          const list = membersByGroup.get(m.group_id) ?? [];
          list.push({ profile_id: m.profile_id });
          membersByGroup.set(m.group_id, list);
        }
      }
    }

    const hydrated = groupRows.map((g) => ({
      ...g,
      group_members: membersByGroup.get(g.id) ?? [],
    }));

    return NextResponse.json({ groups: hydrated }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Friend lists could not be loaded. Check your connection and try again.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonObject(request);
    if (!body) return NextResponse.json({ error: 'Send a valid JSON payload.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const memberIds = body.memberIds;
    if (!name || Array.from(name).length > 60) return NextResponse.json({ error: 'Group name must be 1–60 characters.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    if (!Array.isArray(memberIds) || memberIds.length > 100 || memberIds.some((id: unknown) => typeof id !== 'string' || !UUID.test(id)) || new Set(memberIds).size !== memberIds.length) {
      return NextResponse.json({ error: 'Choose up to 100 unique friends.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Your session has expired. Sign in again.' }, { status: 401, headers: PRIVATE_NO_STORE_HEADERS });
    if (memberIds.includes(user.id)) return NextResponse.json({ error: 'You are included in the group automatically.' }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    const { data, error } = await supabase.rpc('create_friend_group', { p_name: name, p_member_ids: memberIds });
    if (error) return NextResponse.json({ error: toPublicErrorMessage(error, 'Friend group could not be created. Select accepted friends and try again.') }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
    return NextResponse.json({ groupId: data, group: { id: data } }, { status: 201, headers: PRIVATE_NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Friend group could not be created. Check your connection and try again.' }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
