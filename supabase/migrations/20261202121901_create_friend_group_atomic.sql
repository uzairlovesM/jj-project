-- Create a friend list and all memberships atomically; validate accepted-friend membership server-side.
create or replace function public.create_friend_group(p_name text, p_member_ids uuid[])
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

revoke all on function public.create_friend_group(text,uuid[]) from public, anon;
grant execute on function public.create_friend_group(text,uuid[]) to authenticated;
