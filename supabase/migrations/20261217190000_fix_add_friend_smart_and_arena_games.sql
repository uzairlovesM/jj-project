-- 1. Fix 42501 permission denied on public.add_friend_smart -> private.add_friend_smart
create or replace function public.add_friend_smart(p_target_id uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select private.add_friend_smart(p_target_id);
$$;

revoke all on function public.add_friend_smart(uuid) from public, anon;
grant execute on function public.add_friend_smart(uuid) to authenticated;

revoke all on function private.add_friend_smart(uuid) from public, anon;
grant execute on function private.add_friend_smart(uuid) to authenticated;

-- 2. Allow 'ludo' alongside 'connect4' and 'chess' in nexora_game_rooms
alter table public.nexora_game_rooms
  drop constraint if exists nexora_game_rooms_game_type_check;

alter table public.nexora_game_rooms
  add constraint nexora_game_rooms_game_type_check
  check (game_type = any (array['connect4'::text, 'chess'::text, 'ludo'::text]));
