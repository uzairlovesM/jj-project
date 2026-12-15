create or replace function private.update_profile_cover(p_cover_file_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_user_prefix text;
begin
  if v_user is null then raise exception 'Authentication required.'; end if;
  v_user_prefix := left(replace(v_user::text, '-', ''), 16);

  if p_cover_file_id is not null and (
    p_cover_file_id !~ '^[A-Za-z0-9_-]{32,36}$'
    or left(p_cover_file_id, 16) <> v_user_prefix
  ) then
    raise exception 'Profile cover reference is invalid.';
  end if;

  update public.nexora_profiles
  set cover_file_id = p_cover_file_id,
      updated_at = now()
  where id = v_user;
  if not found then raise exception 'Profile not found.'; end if;
  return true;
end;
$$;

revoke all on function private.update_profile_cover(text) from public, anon, authenticated;
grant execute on function private.update_profile_cover(text) to authenticated;
