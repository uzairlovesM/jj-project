-- Keep the public RPC API invoker-only; privileged logic lives in the private schema.
create or replace function private.update_profile_settings(
  p_profile_visibility text,
  p_discoverable boolean,
  p_friend_request_policy text,
  p_stranger_message_policy text,
  p_show_online_status boolean,
  p_show_read_receipts boolean,
  p_locale text,
  p_birth_date_visibility text,
  p_birthday_visible boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if p_profile_visibility is null or p_profile_visibility not in ('public','friends','private') then raise exception 'Unsupported profile visibility.'; end if;
  if p_friend_request_policy is null or p_friend_request_policy not in ('everyone','friends_of_friends','nobody') then raise exception 'Unsupported friend request policy.'; end if;
  if p_stranger_message_policy is null or p_stranger_message_policy not in ('everyone','friends','requests','nobody') then raise exception 'Unsupported message privacy policy.'; end if;
  if p_locale is null or p_locale not in ('en','ur','roman') then raise exception 'Unsupported language.'; end if;
  if p_birth_date_visibility is null or p_birth_date_visibility not in ('private','friends') then raise exception 'Birthday visibility must be private or friends-only.'; end if;
  if p_discoverable is null or p_show_online_status is null or p_show_read_receipts is null or p_birthday_visible is null then
    raise exception 'Boolean settings must be explicitly provided.';
  end if;

  perform private.update_private_profile(null, p_birth_date_visibility, p_birthday_visible);
  update public.nexora_profiles
  set profile_visibility = p_profile_visibility,
      discoverable = p_discoverable,
      friend_request_policy = p_friend_request_policy,
      stranger_message_policy = p_stranger_message_policy,
      show_online_status = p_show_online_status,
      show_read_receipts = p_show_read_receipts,
      locale = p_locale,
      updated_at = now()
  where id = auth.uid();
  return true;
end;
$$;
revoke all on function private.update_profile_settings(text,boolean,text,text,boolean,boolean,text,text,boolean) from public, anon, authenticated;
grant execute on function private.update_profile_settings(text,boolean,text,text,boolean,boolean,text,text,boolean) to authenticated;

create or replace function public.update_profile_settings(
  p_profile_visibility text,
  p_discoverable boolean,
  p_friend_request_policy text,
  p_stranger_message_policy text,
  p_show_online_status boolean,
  p_show_read_receipts boolean,
  p_locale text,
  p_birth_date_visibility text,
  p_birthday_visible boolean
)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.update_profile_settings(p_profile_visibility, p_discoverable, p_friend_request_policy,
    p_stranger_message_policy, p_show_online_status, p_show_read_receipts, p_locale,
    p_birth_date_visibility, p_birthday_visible);
$$;
revoke all on function public.update_profile_settings(text,boolean,text,text,boolean,boolean,text,text,boolean) from public, anon;
grant execute on function public.update_profile_settings(text,boolean,text,text,boolean,boolean,text,text,boolean) to authenticated;

create or replace function private.update_profile_settings_v2(
  p_profile_visibility text,
  p_discoverable boolean,
  p_friend_request_policy text,
  p_stranger_message_policy text,
  p_show_online_status boolean,
  p_show_read_receipts boolean,
  p_locale text,
  p_birth_date_visibility text,
  p_birthday_visible boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.update_profile_settings(p_profile_visibility, p_discoverable, p_friend_request_policy,
    p_stranger_message_policy, p_show_online_status, p_show_read_receipts, p_locale,
    p_birth_date_visibility, p_birthday_visible);
  return (select stranger_message_policy from public.nexora_profiles where id = auth.uid());
end;
$$;
revoke all on function private.update_profile_settings_v2(text,boolean,text,text,boolean,boolean,text,text,boolean) from public, anon, authenticated;
grant execute on function private.update_profile_settings_v2(text,boolean,text,text,boolean,boolean,text,text,boolean) to authenticated;

create or replace function public.update_profile_settings_v2(
  p_profile_visibility text,
  p_discoverable boolean,
  p_friend_request_policy text,
  p_stranger_message_policy text,
  p_show_online_status boolean,
  p_show_read_receipts boolean,
  p_locale text,
  p_birth_date_visibility text,
  p_birthday_visible boolean
)
returns text
language sql
security invoker
set search_path = ''
as $$
  select private.update_profile_settings_v2(p_profile_visibility, p_discoverable, p_friend_request_policy,
    p_stranger_message_policy, p_show_online_status, p_show_read_receipts, p_locale,
    p_birth_date_visibility, p_birthday_visible);
$$;
revoke all on function public.update_profile_settings_v2(text,boolean,text,text,boolean,boolean,text,text,boolean) from public, anon;
grant execute on function public.update_profile_settings_v2(text,boolean,text,text,boolean,boolean,text,text,boolean) to authenticated;

create or replace function private.block_profile(p_target_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then raise exception 'Authentication required.'; end if;
  if p_target_id is null or p_target_id = v_actor then raise exception 'Choose another profile to block.'; end if;
  insert into public.nexora_blocks (blocker_id, blocked_id)
  values (v_actor, p_target_id)
  on conflict (blocker_id, blocked_id) do nothing;
  delete from public.nexora_friendships
  where (requester_id = v_actor and addressee_id = p_target_id)
     or (requester_id = p_target_id and addressee_id = v_actor);
  delete from public.nexora_followers
  where (follower_id = v_actor and followed_id = p_target_id)
     or (follower_id = p_target_id and followed_id = v_actor);
  return true;
end;
$$;
revoke all on function private.block_profile(uuid) from public, anon, authenticated;
grant execute on function private.block_profile(uuid) to authenticated;

create or replace function public.block_profile(p_target_id uuid)
returns boolean
language sql
security invoker
set search_path = ''
as $$ select private.block_profile(p_target_id); $$;
revoke all on function public.block_profile(uuid) from public, anon;
grant execute on function public.block_profile(uuid) to authenticated;

create or replace function private.create_friend_group(p_name text, p_member_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_group_id uuid;
  v_members uuid[] := coalesce(p_member_ids, array[]::uuid[]);
begin
  if v_actor is null then raise exception 'Authentication required.'; end if;
  if p_name is null or char_length(trim(p_name)) < 1 or char_length(trim(p_name)) > 60 then
    raise exception 'Friend group name must be 1–60 characters.';
  end if;
  if cardinality(v_members) > 100 then raise exception 'A friend group can include at most 100 other members.'; end if;
  if v_actor = any(v_members) then raise exception 'You are added to your friend group automatically.'; end if;
  if cardinality(v_members) <> (select count(distinct member_id)::int from unnest(v_members) as selected(member_id)) then
    raise exception 'Choose each friend only once.';
  end if;
  if exists (
    select 1 from unnest(v_members) as selected(member_id)
    where not exists (
      select 1 from public.nexora_friendships f
      where f.status = 'accepted'
        and ((f.requester_id = v_actor and f.addressee_id = selected.member_id)
          or (f.requester_id = selected.member_id and f.addressee_id = v_actor))
    )
  ) then raise exception 'Friend groups can include accepted friends only.'; end if;
  insert into public.nexora_friend_groups(owner_id, name)
  values(v_actor, trim(p_name))
  returning id into v_group_id;
  insert into public.nexora_friend_group_members(group_id, profile_id)
  values(v_group_id, v_actor);
  insert into public.nexora_friend_group_members(group_id, profile_id)
  select v_group_id, selected.member_id from unnest(v_members) as selected(member_id);
  return v_group_id;
end;
$$;
revoke all on function private.create_friend_group(text,uuid[]) from public, anon, authenticated;
grant execute on function private.create_friend_group(text,uuid[]) to authenticated;

create or replace function public.create_friend_group(p_name text, p_member_ids uuid[])
returns uuid
language sql
security invoker
set search_path = ''
as $$ select private.create_friend_group(p_name, p_member_ids); $$;
revoke all on function public.create_friend_group(text,uuid[]) from public, anon;
grant execute on function public.create_friend_group(text,uuid[]) to authenticated;
