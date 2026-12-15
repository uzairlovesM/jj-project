-- Optional profile fields and a safer server-side update contract.
alter table public.nexora_profiles
  add column if not exists website_url text,
  add column if not exists location_label text,
  add column if not exists cover_file_id text;

alter table public.nexora_profiles
  drop constraint if exists nexora_profiles_website_url_check,
  drop constraint if exists nexora_profiles_location_label_check,
  drop constraint if exists nexora_profiles_cover_file_id_check;

alter table public.nexora_profiles
  add constraint nexora_profiles_website_url_check
    check (website_url is null or (char_length(website_url) <= 2048 and website_url ~ '^https://[^[:space:]]+$')),
  add constraint nexora_profiles_location_label_check
    check (location_label is null or (char_length(trim(location_label)) between 1 and 80)),
  add constraint nexora_profiles_cover_file_id_check
    check (cover_file_id is null or cover_file_id ~ '^[A-Za-z0-9_-]{1,36}$');

create or replace function private.update_public_profile_v2(
  p_username text,
  p_display_name text,
  p_bio text,
  p_locale text,
  p_interests jsonb,
  p_website_url text,
  p_location_label text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_website text := nullif(trim(coalesce(p_website_url, '')), '');
  v_location text := nullif(trim(coalesce(p_location_label, '')), '');
begin
  if v_user is null then raise exception 'Authentication required.'; end if;
  if v_website is not null and (char_length(v_website) > 2048 or v_website !~ '^https://[^[:space:]]+$') then
    raise exception 'Website must be a valid HTTPS link up to 2,048 characters.';
  end if;
  if v_location is not null and char_length(v_location) > 80 then
    raise exception 'Location must be 80 characters or fewer.';
  end if;

  perform private.update_public_profile(p_username, p_display_name, p_bio, p_locale, p_interests);
  update public.nexora_profiles
  set website_url = v_website,
      location_label = v_location,
      updated_at = now()
  where id = v_user;
  return true;
end;
$$;
revoke all on function private.update_public_profile_v2(text,text,text,text,jsonb,text,text) from public, anon, authenticated;
grant execute on function private.update_public_profile_v2(text,text,text,text,jsonb,text,text) to authenticated;

create or replace function public.update_public_profile_v2(
  p_username text,
  p_display_name text,
  p_bio text,
  p_locale text,
  p_interests jsonb,
  p_website_url text,
  p_location_label text
)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.update_public_profile_v2(p_username, p_display_name, p_bio, p_locale, p_interests, p_website_url, p_location_label);
$$;
revoke all on function public.update_public_profile_v2(text,text,text,text,jsonb,text,text) from public, anon;
grant execute on function public.update_public_profile_v2(text,text,text,text,jsonb,text,text) to authenticated;

create or replace function private.update_profile_cover(p_cover_file_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if p_cover_file_id is not null and p_cover_file_id !~ '^[A-Za-z0-9_-]{1,36}$' then
    raise exception 'Profile cover reference is invalid.';
  end if;
  update public.nexora_profiles
  set cover_file_id = p_cover_file_id,
      updated_at = now()
  where id = auth.uid();
  if not found then raise exception 'Profile not found.'; end if;
  return true;
end;
$$;
revoke all on function private.update_profile_cover(text) from public, anon, authenticated;
grant execute on function private.update_profile_cover(text) to authenticated;

create or replace function public.update_profile_cover(p_cover_file_id text)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.update_profile_cover(p_cover_file_id);
$$;
revoke all on function public.update_profile_cover(text) from public, anon;
grant execute on function public.update_profile_cover(text) to authenticated;
