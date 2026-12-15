-- Keep blocking and relationship cleanup atomic: no partial block state.
create or replace function public.block_profile(p_target_id uuid)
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

revoke all on function public.block_profile(uuid) from public, anon;
grant execute on function public.block_profile(uuid) to authenticated;
