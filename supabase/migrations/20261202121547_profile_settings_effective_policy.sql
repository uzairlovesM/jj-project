-- Return the policy actually retained after age-based database triggers run.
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
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.update_profile_settings(
    p_profile_visibility, p_discoverable, p_friend_request_policy,
    p_stranger_message_policy, p_show_online_status, p_show_read_receipts,
    p_locale, p_birth_date_visibility, p_birthday_visible
  );
  return (select stranger_message_policy from public.nexora_profiles where id = auth.uid());
end;
$$;

revoke all on function public.update_profile_settings_v2(text,boolean,text,text,boolean,boolean,text,text,boolean) from public, anon;
grant execute on function public.update_profile_settings_v2(text,boolean,text,text,boolean,boolean,text,text,boolean) to authenticated;
