-- Apply public and private profile settings as one transaction.
-- The private updater recalculates age_band first so the existing teen guard
-- remains authoritative when the public messaging policy is changed.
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

revoke all on function public.update_profile_settings(text,boolean,text,text,boolean,boolean,text,text,boolean) from public, anon;
grant execute on function public.update_profile_settings(text,boolean,text,text,boolean,boolean,text,text,boolean) to authenticated;
