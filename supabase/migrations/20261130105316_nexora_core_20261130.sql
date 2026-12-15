-- Nexora core schema. Correct-answer material is isolated in the non-exposed private schema.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists public.nexora_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  friend_id text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  display_name text not null default 'Member',
  bio text not null default '',
  avatar_file_id text,
  profile_visibility text not null default 'private' check (profile_visibility in ('public','friends','private')),
  discoverable boolean not null default false,
  onboarding_completed boolean not null default false,
  friend_request_policy text not null default 'friends_of_friends' check (friend_request_policy in ('everyone','friends_of_friends','nobody')),
  stranger_message_policy text not null default 'friends' check (stranger_message_policy in ('everyone','friends','nobody')),
  show_online_status boolean not null default true,
  show_read_receipts boolean not null default true,
  locale text not null default 'en' check (locale in ('en','ur','roman')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists private.profile_private_details (
  profile_id uuid primary key references public.nexora_profiles(id) on delete cascade,
  birth_date date,
  birth_date_visibility text not null default 'private' check (birth_date_visibility in ('private','friends','public')),
  birthday_visible boolean not null default false,
  age_band text not null default 'adult' check (age_band in ('teen','adult'))
);
revoke all on private.profile_private_details from public, anon, authenticated;

create table if not exists public.nexora_profile_interests (
  profile_id uuid not null references public.nexora_profiles(id) on delete cascade,
  interest text not null,
  created_at timestamptz not null default now(),
  primary key (profile_id, interest)
);

create table if not exists public.nexora_friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.nexora_profiles(id) on delete cascade,
  addressee_id uuid not null references public.nexora_profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id),
  unique (requester_id, addressee_id)
);
create index if not exists friendships_addressee_status_idx on public.nexora_friendships(addressee_id,status);
create index if not exists friendships_requester_status_idx on public.nexora_friendships(requester_id,status);

create table if not exists public.nexora_followers (
  follower_id uuid not null references public.nexora_profiles(id) on delete cascade,
  followed_id uuid not null references public.nexora_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create table if not exists public.nexora_blocks (
  blocker_id uuid not null references public.nexora_profiles(id) on delete cascade,
  blocked_id uuid not null references public.nexora_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.nexora_friend_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.nexora_profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);
create table if not exists public.nexora_friend_group_members (
  group_id uuid not null references public.nexora_friend_groups(id) on delete cascade,
  profile_id uuid not null references public.nexora_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, profile_id)
);

create table if not exists public.nexora_campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.nexora_profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  slug text not null unique,
  description text not null default '' check (char_length(description) <= 1000),
  category text not null default 'General knowledge',
  visibility text not null default 'public' check (visibility in ('public','friends','code_only')),
  status text not null default 'published' check (status in ('draft','published','archived')),
  cover_file_id text,
  time_limit_seconds integer check (time_limit_seconds is null or time_limit_seconds between 60 and 14400),
  starts_at timestamptz,
  ends_at timestamptz,
  shuffle_questions boolean not null default false,
  shuffle_options boolean not null default false,
  results_release text not null default 'instant' check (results_release in ('instant','after_all','manual','scheduled')),
  results_release_at timestamptz,
  result_mode text not null default 'score_only' check (result_mode in ('score_only','full_review','leaderboard')),
  leaderboard_visibility text not null default 'creator' check (leaderboard_visibility in ('creator','participants','public','hidden')),
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at),
  check (results_release <> 'scheduled' or results_release_at is not null)
);
create index if not exists campaigns_public_feed_idx on public.nexora_campaigns(status,visibility,published_at desc) where status='published' and visibility='public';
create index if not exists campaigns_owner_idx on public.nexora_campaigns(owner_id,created_at desc);

create table if not exists public.nexora_campaign_questions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.nexora_campaigns(id) on delete cascade,
  prompt text not null check (char_length(prompt) between 1 and 500),
  question_type text not null check (question_type in ('single_choice','multiple_select','true_false','short_text')),
  options jsonb not null default '[]'::jsonb,
  points integer not null default 1 check (points between 1 and 100),
  position integer not null check (position > 0),
  media_file_id text,
  created_at timestamptz not null default now(),
  unique (campaign_id,position),
  check (jsonb_typeof(options) = 'array')
);
create index if not exists campaign_questions_campaign_idx on public.nexora_campaign_questions(campaign_id,position);

create table if not exists public.nexora_campaign_attempts (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.nexora_campaigns(id) on delete cascade,
  participant_id uuid not null references public.nexora_profiles(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress','completed','expired')),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  result_released boolean not null default false,
  last_activity_at timestamptz not null default now(),
  unique (campaign_id,participant_id)
);
create index if not exists campaign_attempts_campaign_status_idx on public.nexora_campaign_attempts(campaign_id,status);
create index if not exists campaign_attempts_participant_idx on public.nexora_campaign_attempts(participant_id,started_at desc);

create table if not exists public.nexora_campaign_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.nexora_campaign_attempts(id) on delete cascade,
  question_id uuid not null references public.nexora_campaign_questions(id) on delete cascade,
  selected_options jsonb not null default '[]'::jsonb,
  answered_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (attempt_id,question_id),
  check (jsonb_typeof(selected_options) = 'array')
);

create table if not exists private.campaign_secrets (
  campaign_id uuid primary key references public.nexora_campaigns(id) on delete cascade,
  join_code_hash text,
  join_code_last_four text,
  created_at timestamptz not null default now()
);
create table if not exists private.campaign_answer_keys (
  question_id uuid primary key references public.nexora_campaign_questions(id) on delete cascade,
  correct_options jsonb not null check (jsonb_typeof(correct_options) = 'array')
);
create table if not exists private.campaign_attempt_results (
  attempt_id uuid primary key references public.nexora_campaign_attempts(id) on delete cascade,
  score integer not null,
  max_score integer not null,
  correct_count integer not null,
  calculated_at timestamptz not null default now()
);
create table if not exists private.campaign_code_attempts (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.nexora_profiles(id) on delete cascade,
  attempted_at timestamptz not null default now()
);
revoke all on all tables in schema private from public, anon, authenticated;

create table if not exists public.nexora_conversations (
  id uuid primary key default gen_random_uuid(),
  conversation_type text not null default 'direct' check (conversation_type in ('direct','group')),
  title text,
  created_by uuid not null references public.nexora_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.nexora_conversation_members (
  conversation_id uuid not null references public.nexora_conversations(id) on delete cascade,
  profile_id uuid not null references public.nexora_profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  muted_until timestamptz,
  archived_at timestamptz,
  primary key (conversation_id,profile_id)
);
create index if not exists conversation_members_profile_idx on public.nexora_conversation_members(profile_id);
create table if not exists public.nexora_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.nexora_conversations(id) on delete cascade,
  sender_id uuid not null references public.nexora_profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 10000),
  message_type text not null default 'text' check (message_type in ('text','image','video','voice','file','system')),
  reply_to_id uuid references public.nexora_messages(id) on delete set null,
  edited_at timestamptz,
  deleted_at timestamptz,
  pinned_at timestamptz,
  created_at timestamptz not null default now(),
  check (char_length(body) > 0 or message_type <> 'text')
);
create index if not exists messages_conversation_created_idx on public.nexora_messages(conversation_id,created_at desc);
create table if not exists public.nexora_message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.nexora_messages(id) on delete cascade,
  provider text not null default 'appwrite' check (provider in ('appwrite','supabase')),
  bucket_id text not null,
  file_id text not null,
  file_name text not null,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0),
  duration_seconds numeric,
  created_at timestamptz not null default now(),
  unique (provider,bucket_id,file_id)
);
create table if not exists public.nexora_message_reactions (
  message_id uuid not null references public.nexora_messages(id) on delete cascade,
  profile_id uuid not null references public.nexora_profiles(id) on delete cascade,
  reaction text not null check (char_length(reaction) between 1 and 32),
  created_at timestamptz not null default now(),
  primary key (message_id,profile_id,reaction)
);
create table if not exists public.nexora_message_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.nexora_profiles(id) on delete cascade,
  recipient_id uuid not null references public.nexora_profiles(id) on delete cascade,
  initial_message text not null check (char_length(initial_message) between 1 and 2000),
  status text not null default 'pending' check (status in ('pending','accepted','declined','blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
create table if not exists public.nexora_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.nexora_profiles(id) on delete cascade,
  actor_id uuid references public.nexora_profiles(id) on delete set null,
  notification_type text not null,
  entity_id uuid,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_recipient_idx on public.nexora_notifications(recipient_id,created_at desc);
create table if not exists public.nexora_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.nexora_profiles(id) on delete cascade,
  reported_profile_id uuid references public.nexora_profiles(id) on delete cascade,
  campaign_id uuid references public.nexora_campaigns(id) on delete cascade,
  message_id uuid references public.nexora_messages(id) on delete cascade,
  reason text not null check (char_length(reason) between 5 and 1000),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  check (num_nonnulls(reported_profile_id,campaign_id,message_id) = 1)
);

-- Authorization helpers are private and not exposed through the Data API.
create or replace function private.are_friends(p_user_a uuid,p_user_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.nexora_friendships f
    where f.status='accepted'
      and ((f.requester_id=p_user_a and f.addressee_id=p_user_b) or (f.requester_id=p_user_b and f.addressee_id=p_user_a))
  );
$$;
revoke all on function private.are_friends(uuid,uuid) from public, anon;
grant execute on function private.are_friends(uuid,uuid) to authenticated;

create or replace function private.create_campaign(p_campaign jsonb,p_questions jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_campaign_id uuid;
  v_slug text;
  v_join_code text := upper(substr(encode(extensions.gen_random_bytes(8),'hex'),1,8));
  v_question jsonb;
  v_question_id uuid;
  v_position integer := 0;
  v_slug_base text;
begin
  if v_user is null then raise exception 'Authentication required.'; end if;
  if not exists(select 1 from public.nexora_profiles p where p.id=v_user and p.onboarding_completed) then raise exception 'Complete your profile before creating a campaign.'; end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) < 1 or jsonb_array_length(p_questions) > 100 then
    raise exception 'A campaign must contain between 1 and 100 questions.';
  end if;
  if nullif(trim(p_campaign->>'title'),'') is null then raise exception 'Campaign title is required.'; end if;
  if p_campaign->>'visibility' not in ('public','friends','code_only') then raise exception 'Invalid campaign visibility.'; end if;
  if coalesce(p_campaign->>'results_release','instant') not in ('instant','after_all','manual','scheduled') then raise exception 'Invalid result release setting.'; end if;
  if coalesce(p_campaign->>'result_mode','score_only') not in ('score_only','full_review','leaderboard') then raise exception 'Invalid result display setting.'; end if;
  if coalesce(p_campaign->>'leaderboard_visibility','creator') not in ('creator','participants','public','hidden') then raise exception 'Invalid leaderboard setting.'; end if;
  if p_campaign->>'results_release' = 'scheduled' and nullif(p_campaign->>'results_release_at','') is null then raise exception 'A release date is required for scheduled results.'; end if;

  v_slug_base := trim(both '-' from regexp_replace(lower(p_campaign->>'title'),'[^a-z0-9]+','-','g'));
  v_slug := left(coalesce(nullif(v_slug_base,''),'campaign'),60) || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,8);
  insert into public.nexora_campaigns(owner_id,title,slug,description,category,visibility,status,cover_file_id,time_limit_seconds,starts_at,ends_at,shuffle_questions,shuffle_options,results_release,results_release_at,result_mode,leaderboard_visibility)
  values(v_user,trim(p_campaign->>'title'),v_slug,coalesce(p_campaign->>'description',''),coalesce(p_campaign->>'category','General knowledge'),p_campaign->>'visibility','published',nullif(p_campaign->>'cover_file_id',''),nullif(p_campaign->>'time_limit_seconds','')::integer,nullif(p_campaign->>'starts_at','')::timestamptz,nullif(p_campaign->>'ends_at','')::timestamptz,coalesce((p_campaign->>'shuffle_questions')::boolean,false),coalesce((p_campaign->>'shuffle_options')::boolean,false),coalesce(p_campaign->>'results_release','instant'),nullif(p_campaign->>'results_release_at','')::timestamptz,coalesce(p_campaign->>'result_mode','score_only'),coalesce(p_campaign->>'leaderboard_visibility','creator'))
  returning id into v_campaign_id;

  insert into private.campaign_secrets(campaign_id,join_code_hash,join_code_last_four)
  values(v_campaign_id,encode(extensions.digest(v_join_code,'sha256'),'hex'),right(v_join_code,4));

  for v_question in select value from jsonb_array_elements(p_questions) loop
    v_position := v_position + 1;
    if nullif(trim(v_question->>'prompt'),'') is null then raise exception 'Question % needs a prompt.',v_position; end if;
    if v_question->>'type' not in ('single_choice','multiple_select','true_false','short_text') then raise exception 'Unsupported question type at question %.',v_position; end if;
    if jsonb_typeof(coalesce(v_question->'options','[]'::jsonb)) <> 'array' then raise exception 'Question options must be an array.'; end if;
    if jsonb_typeof(coalesce(v_question->'correct','[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(v_question->'correct','[]'::jsonb)) < 1 then raise exception 'Question % needs at least one correct answer.',v_position; end if;
    if v_question->>'type' in ('single_choice','true_false') and jsonb_array_length(v_question->'correct')<>1 then raise exception 'Question % must have exactly one correct answer.',v_position; end if;
    if v_question->>'type' in ('single_choice','multiple_select') and (jsonb_array_length(coalesce(v_question->'options','[]'::jsonb))<2 or jsonb_array_length(coalesce(v_question->'options','[]'::jsonb))>8) then raise exception 'Question % must have between 2 and 8 options.',v_position; end if;
    if v_question->>'type'='true_false' and jsonb_array_length(coalesce(v_question->'options','[]'::jsonb))<>2 then raise exception 'True/False question % must have two options.',v_position; end if;
    if v_question->>'type'<>'short_text' and exists(select 1 from jsonb_array_elements_text(v_question->'correct') correct_value where not exists(select 1 from jsonb_array_elements(coalesce(v_question->'options','[]'::jsonb)) option_value where option_value->>'id'=correct_value)) then raise exception 'Question % has a correct answer that is not one of its options.',v_position; end if;
    if v_question->>'type'<>'short_text' and exists(select 1 from jsonb_array_elements(coalesce(v_question->'options','[]'::jsonb)) option_value where nullif(trim(option_value->>'id'),'') is null or nullif(trim(option_value->>'text'),'') is null) then raise exception 'Question % has an empty option.',v_position; end if;
    if v_question->>'type'='short_text' and nullif(trim(v_question->'correct'->>0),'') is null then raise exception 'Question % needs a non-empty accepted answer.',v_position; end if;
    if v_question->>'type'='short_text' and char_length(trim(v_question->'correct'->>0))>200 then raise exception 'Short answer for question % is too long.',v_position; end if;
    insert into public.nexora_campaign_questions(campaign_id,prompt,question_type,options,points,position)
    values(v_campaign_id,trim(v_question->>'prompt'),v_question->>'type',coalesce(v_question->'options','[]'::jsonb),greatest(1,least(100,coalesce((v_question->>'points')::integer,1))),v_position)
    returning id into v_question_id;
    insert into private.campaign_answer_keys(question_id,correct_options) values(v_question_id,v_question->'correct');
  end loop;

  return jsonb_build_object('id',v_campaign_id,'slug',v_slug,'join_code',v_join_code,'title',trim(p_campaign->>'title'));
end;
$$;
revoke all on function private.create_campaign(jsonb,jsonb) from public, anon;
grant execute on function private.create_campaign(jsonb,jsonb) to authenticated;
create or replace function public.create_campaign(p_campaign jsonb,p_questions jsonb)
returns jsonb language sql security invoker set search_path = '' as $$ select private.create_campaign(p_campaign,p_questions); $$;
revoke all on function public.create_campaign(jsonb,jsonb) from public, anon;
grant execute on function public.create_campaign(jsonb,jsonb) to authenticated;

create or replace function private.start_campaign_attempt(p_campaign_id uuid,p_join_code text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid(); v_campaign public.nexora_campaigns%rowtype; v_attempt public.nexora_campaign_attempts%rowtype; v_valid_code boolean := false;
begin
  if v_user is null then raise exception 'Authentication required.'; end if;
  if not exists(select 1 from public.nexora_profiles p where p.id=v_user and p.onboarding_completed) then raise exception 'Complete your profile before joining a campaign.'; end if;
  select * into v_campaign from public.nexora_campaigns where id=p_campaign_id and status='published';
  if not found then raise exception 'Campaign not found or not published.'; end if;
  if v_campaign.owner_id=v_user then raise exception 'Campaign creators cannot join their own campaign.'; end if;
  if v_campaign.starts_at is not null and now() < v_campaign.starts_at then raise exception 'Campaign has not started yet.'; end if;
  if v_campaign.ends_at is not null and now() > v_campaign.ends_at then raise exception 'Campaign has ended.'; end if;
  if exists(select 1 from public.nexora_blocks b where (b.blocker_id=v_campaign.owner_id and b.blocked_id=v_user) or (b.blocker_id=v_user and b.blocked_id=v_campaign.owner_id)) then raise exception 'This campaign is not available to your account.'; end if;
  if v_campaign.visibility='friends' and not private.are_friends(v_user,v_campaign.owner_id) then raise exception 'This campaign is for accepted friends only.'; end if;
  if v_campaign.visibility='code_only' then
    select exists(select 1 from private.campaign_secrets s where s.campaign_id=p_campaign_id and s.join_code_hash=encode(extensions.digest(upper(trim(coalesce(p_join_code,''))),'sha256'),'hex')) into v_valid_code;
    if not v_valid_code then raise exception 'The campaign code is invalid.'; end if;
  end if;
  select * into v_attempt from public.nexora_campaign_attempts where campaign_id=p_campaign_id and participant_id=v_user;
  if found then
    if v_attempt.status='completed' then raise exception 'You have already completed this campaign.'; end if;
    if v_campaign.time_limit_seconds is not null and now() > v_attempt.started_at + make_interval(secs => v_campaign.time_limit_seconds) then
      perform private.submit_campaign_attempt(v_attempt.id);
      return jsonb_build_object('attempt_id',v_attempt.id,'resumed',true,'expired',true);
    end if;
    return jsonb_build_object('attempt_id',v_attempt.id,'resumed',true);
  end if;
  insert into public.nexora_campaign_attempts(campaign_id,participant_id) values(p_campaign_id,v_user) returning * into v_attempt;
  return jsonb_build_object('attempt_id',v_attempt.id,'resumed',false);
end;
$$;
revoke all on function private.start_campaign_attempt(uuid,text) from public, anon;
grant execute on function private.start_campaign_attempt(uuid,text) to authenticated;
create or replace function public.start_campaign_attempt(p_campaign_id uuid,p_join_code text default null)
returns jsonb language sql security invoker set search_path = '' as $$ select private.start_campaign_attempt(p_campaign_id,p_join_code); $$;
revoke all on function public.start_campaign_attempt(uuid,text) from public, anon;
grant execute on function public.start_campaign_attempt(uuid,text) to authenticated;

create or replace function private.save_campaign_answer(p_attempt_id uuid,p_question_id uuid,p_selected_options jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_attempt public.nexora_campaign_attempts%rowtype; v_question public.nexora_campaign_questions%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_attempt from public.nexora_campaign_attempts where id=p_attempt_id and participant_id=auth.uid() for update;
  if not found then raise exception 'Attempt not found.'; end if;
  if v_attempt.status <> 'in_progress' then raise exception 'This attempt is already submitted.'; end if;
  if exists(select 1 from public.nexora_campaigns c where c.id=v_attempt.campaign_id and c.time_limit_seconds is not null and now()>v_attempt.started_at+make_interval(secs=>c.time_limit_seconds)) then
    raise exception 'Time limit expired. Submit the answers already saved.';
  end if;
  if jsonb_typeof(p_selected_options) <> 'array' then raise exception 'Answer must be an array.'; end if;
  select * into v_question from public.nexora_campaign_questions where id=p_question_id and campaign_id=v_attempt.campaign_id;
  if not found then raise exception 'Question does not belong to this campaign.'; end if;
  if v_question.question_type <> 'short_text' and exists (
    select 1 from jsonb_array_elements(p_selected_options) answer
    where not exists(select 1 from jsonb_array_elements(v_question.options) option_item where option_item->>'id'=answer#>>'{}')
  ) then raise exception 'Answer contains an invalid option.'; end if;
  if v_question.question_type='short_text' and jsonb_array_length(p_selected_options)>1 then raise exception 'Only one text answer is allowed.'; end if;
  insert into public.nexora_campaign_answers(attempt_id,question_id,selected_options)
  values(p_attempt_id,p_question_id,p_selected_options)
  on conflict(attempt_id,question_id) do update set selected_options=excluded.selected_options,updated_at=now(),answered_at=now();
  update public.nexora_campaign_attempts set last_activity_at=now() where id=p_attempt_id;
  return true;
end;
$$;
revoke all on function private.save_campaign_answer(uuid,uuid,jsonb) from public, anon;
grant execute on function private.save_campaign_answer(uuid,uuid,jsonb) to authenticated;
create or replace function public.save_campaign_answer(p_attempt_id uuid,p_question_id uuid,p_selected_options jsonb)
returns boolean language sql security invoker set search_path = '' as $$ select private.save_campaign_answer(p_attempt_id,p_question_id,p_selected_options); $$;
revoke all on function public.save_campaign_answer(uuid,uuid,jsonb) from public, anon;
grant execute on function public.save_campaign_answer(uuid,uuid,jsonb) to authenticated;

create or replace function private.submit_campaign_attempt(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_attempt public.nexora_campaign_attempts%rowtype; v_campaign public.nexora_campaigns%rowtype;
  v_score integer := 0; v_max integer := 0; v_correct integer := 0; v_count integer := 0; v_release boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_attempt from public.nexora_campaign_attempts where id=p_attempt_id and participant_id=auth.uid() for update;
  if not found then raise exception 'Attempt not found.'; end if;
  if v_attempt.status='completed' then
    select score,max_score,correct_count into v_score,v_max,v_correct from private.campaign_attempt_results where attempt_id=p_attempt_id;
    return jsonb_build_object('already_submitted',true,'result_released',v_attempt.result_released,'score',case when v_attempt.result_released then v_score else null end,'max_score',case when v_attempt.result_released then v_max else null end,'correct_count',case when v_attempt.result_released then v_correct else null end);
  end if;
  select * into v_campaign from public.nexora_campaigns where id=v_attempt.campaign_id;
  select count(*),coalesce(sum(q.points),0),coalesce(sum(case when
    q.question_type='short_text' and lower(trim(coalesce(a.selected_options->>0,'')))=lower(trim(coalesce(k.correct_options->>0,''))) then q.points
    when q.question_type<>'short_text' and to_jsonb(array(select jsonb_array_elements_text(coalesce(a.selected_options,'[]'::jsonb)) order by 1))=to_jsonb(array(select jsonb_array_elements_text(k.correct_options) order by 1)) then q.points
    else 0 end),0),coalesce(sum(case when
    q.question_type='short_text' and lower(trim(coalesce(a.selected_options->>0,'')))=lower(trim(coalesce(k.correct_options->>0,''))) then 1
    when q.question_type<>'short_text' and to_jsonb(array(select jsonb_array_elements_text(coalesce(a.selected_options,'[]'::jsonb)) order by 1))=to_jsonb(array(select jsonb_array_elements_text(k.correct_options) order by 1)) then 1
    else 0 end),0)
  into v_count,v_max,v_score,v_correct
  from public.nexora_campaign_questions q
  join private.campaign_answer_keys k on k.question_id=q.id
  left join public.nexora_campaign_answers a on a.question_id=q.id and a.attempt_id=p_attempt_id
  where q.campaign_id=v_attempt.campaign_id;
  if v_count=0 then raise exception 'Campaign has no questions.'; end if;
  insert into private.campaign_attempt_results(attempt_id,score,max_score,correct_count) values(p_attempt_id,v_score,v_max,v_correct) on conflict(attempt_id) do update set score=excluded.score,max_score=excluded.max_score,correct_count=excluded.correct_count,calculated_at=now();
  update public.nexora_campaign_attempts set status='completed',submitted_at=now(),last_activity_at=now() where id=p_attempt_id;
  if v_campaign.results_release='instant' then v_release := true;
  elsif v_campaign.results_release='scheduled' and v_campaign.results_release_at <= now() then v_release := true;
  elsif v_campaign.results_release='after_all' then
    select not exists(select 1 from public.nexora_campaign_attempts a where a.campaign_id=v_attempt.campaign_id and a.status='in_progress') into v_release;
  end if;
  if v_release then update public.nexora_campaign_attempts set result_released=true where campaign_id=v_attempt.campaign_id and status='completed'; end if;
  return jsonb_build_object('already_submitted',false,'result_released',v_release,'score',case when v_release then v_score else null end,'max_score',case when v_release then v_max else null end,'correct_count',case when v_release then v_correct else null end);
end;
$$;
revoke all on function private.submit_campaign_attempt(uuid) from public, anon;
grant execute on function private.submit_campaign_attempt(uuid) to authenticated;
create or replace function public.submit_campaign_attempt(p_attempt_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$ select private.submit_campaign_attempt(p_attempt_id); $$;
revoke all on function public.submit_campaign_attempt(uuid) from public, anon;
grant execute on function public.submit_campaign_attempt(uuid) to authenticated;

create or replace function private.release_campaign_results(p_campaign_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if auth.uid() is null or not exists(select 1 from public.nexora_campaigns c where c.id=p_campaign_id and c.owner_id=auth.uid()) then raise exception 'Only the campaign creator can release results.'; end if;
  update public.nexora_campaign_attempts set result_released=true where campaign_id=p_campaign_id and status='completed' and result_released=false;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function private.release_campaign_results(uuid) from public, anon;
grant execute on function private.release_campaign_results(uuid) to authenticated;
create or replace function public.release_campaign_results(p_campaign_id uuid)
returns integer language sql security invoker set search_path = '' as $$ select private.release_campaign_results(p_campaign_id); $$;
revoke all on function public.release_campaign_results(uuid) from public, anon;
grant execute on function public.release_campaign_results(uuid) to authenticated;

create or replace function private.lock_campaign_questions()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_campaign_id uuid;
begin
  v_campaign_id := case when tg_op='DELETE' then old.campaign_id else new.campaign_id end;
  if exists(select 1 from public.nexora_campaign_attempts a where a.campaign_id=v_campaign_id) then raise exception 'Campaign questions are locked after the first participant starts.'; end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.lock_campaign_questions() from public, anon, authenticated;
create trigger lock_campaign_questions_before_change before insert or update or delete on public.nexora_campaign_questions for each row execute function private.lock_campaign_questions();

create or replace function private.create_profile_for_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_base text; v_username text;
begin
  v_base := lower(regexp_replace(coalesce(nullif(new.raw_user_meta_data->>'user_name',''),nullif(split_part(coalesce(new.email,''),'@',1),''),'member'),'[^a-z0-9_]','','g'));
  v_username := left(coalesce(nullif(v_base,''),'member'),18) || '_' || substr(replace(new.id::text,'-',''),1,5);
  insert into public.nexora_profiles(id,username,display_name)
  values(new.id,v_username,coalesce(nullif(new.raw_user_meta_data->>'full_name',''),nullif(new.raw_user_meta_data->>'name',''),nullif(split_part(coalesce(new.email,''),'@',1),''),'Member'))
  on conflict(id) do nothing;
  return new;
end;
$$;
revoke all on function private.create_profile_for_auth_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_nexora on auth.users;
create trigger on_auth_user_created_nexora after insert on auth.users for each row execute function private.create_profile_for_auth_user();
insert into public.nexora_profiles(id,username,display_name)
select u.id,'member_'||substr(replace(u.id::text,'-',''),1,10),coalesce(nullif(u.raw_user_meta_data->>'full_name',''),nullif(split_part(coalesce(u.email,''),'@',1),''),'Member')
from auth.users u on conflict(id) do nothing;

-- RLS is enabled on every exposed public table. No table is anonymously writable.
alter table public.nexora_profiles enable row level security;
alter table public.nexora_profile_interests enable row level security;
alter table public.nexora_friendships enable row level security;
alter table public.nexora_followers enable row level security;
alter table public.nexora_blocks enable row level security;
alter table public.nexora_friend_groups enable row level security;
alter table public.nexora_friend_group_members enable row level security;
alter table public.nexora_campaigns enable row level security;
alter table public.nexora_campaign_questions enable row level security;
alter table public.nexora_campaign_attempts enable row level security;
alter table public.nexora_campaign_answers enable row level security;
alter table public.nexora_conversations enable row level security;
alter table public.nexora_conversation_members enable row level security;
alter table public.nexora_messages enable row level security;
alter table public.nexora_message_attachments enable row level security;
alter table public.nexora_message_reactions enable row level security;
alter table public.nexora_message_requests enable row level security;
alter table public.nexora_notifications enable row level security;
alter table public.nexora_reports enable row level security;

revoke all on public.nexora_profiles,public.nexora_profile_interests,public.nexora_friendships,public.nexora_followers,public.nexora_blocks,public.nexora_friend_groups,public.nexora_friend_group_members,public.nexora_campaigns,public.nexora_campaign_questions,public.nexora_campaign_attempts,public.nexora_campaign_answers,public.nexora_conversations,public.nexora_conversation_members,public.nexora_messages,public.nexora_message_attachments,public.nexora_message_reactions,public.nexora_message_requests,public.nexora_notifications,public.nexora_reports from anon,authenticated;
grant select on public.nexora_profiles to authenticated;
grant update(display_name,bio,avatar_file_id,profile_visibility,discoverable,friend_request_policy,stranger_message_policy,show_online_status,show_read_receipts,locale) on public.nexora_profiles to authenticated;
grant select,insert,delete on public.nexora_profile_interests to authenticated;
grant select,delete on public.nexora_friendships to authenticated;
grant update(status) on public.nexora_friendships to authenticated;
grant select,insert,delete on public.nexora_followers to authenticated;
grant select,insert,delete on public.nexora_blocks to authenticated;
grant select,insert,update,delete on public.nexora_friend_groups,public.nexora_friend_group_members to authenticated;
grant select,update on public.nexora_campaigns to authenticated;
grant select on public.nexora_campaign_questions to authenticated;
grant select on public.nexora_campaign_attempts,public.nexora_campaign_answers to authenticated;
grant select,delete on public.nexora_conversations,public.nexora_conversation_members to authenticated;
grant update(title) on public.nexora_conversations to authenticated;
grant update(last_read_at,muted_until,archived_at) on public.nexora_conversation_members to authenticated;
grant select,delete on public.nexora_messages to authenticated;
grant insert(conversation_id,sender_id,body,message_type,reply_to_id) on public.nexora_messages to authenticated;
grant update(body,edited_at,deleted_at) on public.nexora_messages to authenticated;
grant select,insert,delete on public.nexora_message_attachments,public.nexora_message_reactions to authenticated;
grant select on public.nexora_message_requests to authenticated;
grant update(status) on public.nexora_message_requests to authenticated;
grant select on public.nexora_notifications to authenticated;
grant update(read_at) on public.nexora_notifications to authenticated;
grant select on public.nexora_reports to authenticated;
grant insert(reporter_id,reported_profile_id,campaign_id,message_id,reason) on public.nexora_reports to authenticated;

create policy profiles_read on public.nexora_profiles for select to authenticated using (
  id=(select auth.uid()) or profile_visibility='public' or (profile_visibility='friends' and private.are_friends(id,(select auth.uid())))
);
create policy profiles_update_own on public.nexora_profiles for update to authenticated using (id=(select auth.uid())) with check (id=(select auth.uid()));
create policy interests_read on public.nexora_profile_interests for select to authenticated using (profile_id=(select auth.uid()) or exists(select 1 from public.nexora_profiles p where p.id=profile_id and (p.profile_visibility='public' or (p.profile_visibility='friends' and private.are_friends(p.id,(select auth.uid()))))));
create policy interests_write_own on public.nexora_profile_interests for all to authenticated using (profile_id=(select auth.uid())) with check (profile_id=(select auth.uid()));
create policy friendships_read on public.nexora_friendships for select to authenticated using (requester_id=(select auth.uid()) or addressee_id=(select auth.uid()));
create policy friendships_insert on public.nexora_friendships for insert to authenticated with check (requester_id=(select auth.uid()) and not exists(select 1 from public.nexora_blocks b where (b.blocker_id=requester_id and b.blocked_id=addressee_id) or (b.blocker_id=addressee_id and b.blocked_id=requester_id)));
create policy friendships_update_recipient on public.nexora_friendships for update to authenticated using (addressee_id=(select auth.uid())) with check (addressee_id=(select auth.uid()));
create policy friendships_delete_participant on public.nexora_friendships for delete to authenticated using (requester_id=(select auth.uid()) or addressee_id=(select auth.uid()));
create policy followers_read_participant on public.nexora_followers for select to authenticated using (follower_id=(select auth.uid()) or followed_id=(select auth.uid()));
create policy followers_insert_self on public.nexora_followers for insert to authenticated with check (follower_id=(select auth.uid()) and not exists(select 1 from public.nexora_blocks b where (b.blocker_id=follower_id and b.blocked_id=followed_id) or (b.blocker_id=followed_id and b.blocked_id=follower_id)));
create policy followers_delete_self on public.nexora_followers for delete to authenticated using (follower_id=(select auth.uid()));
create policy blocks_read_self on public.nexora_blocks for select to authenticated using (blocker_id=(select auth.uid()) or blocked_id=(select auth.uid()));
create policy blocks_insert_self on public.nexora_blocks for insert to authenticated with check (blocker_id=(select auth.uid()));
create policy blocks_delete_self on public.nexora_blocks for delete to authenticated using (blocker_id=(select auth.uid()));
create policy friend_groups_read_owner on public.nexora_friend_groups for select to authenticated using (owner_id=(select auth.uid()));
create policy friend_groups_write_owner on public.nexora_friend_groups for all to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()) and exists(select 1 from public.nexora_profiles p where p.id=owner_id and p.onboarding_completed));
create policy friend_group_members_read_owner on public.nexora_friend_group_members for select to authenticated using (exists(select 1 from public.nexora_friend_groups g where g.id=group_id and g.owner_id=(select auth.uid())));
create policy friend_group_members_write_owner on public.nexora_friend_group_members for all to authenticated using (exists(select 1 from public.nexora_friend_groups g where g.id=group_id and g.owner_id=(select auth.uid()))) with check (exists(select 1 from public.nexora_friend_groups g where g.id=group_id and g.owner_id=(select auth.uid())) and exists(select 1 from public.nexora_profiles p where p.id=(select auth.uid()) and p.onboarding_completed) and (profile_id=(select auth.uid()) or private.are_friends((select auth.uid()),profile_id)));

create or replace function private.can_view_campaign(p_campaign_id uuid,p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.nexora_campaigns c where c.id=p_campaign_id and (
    c.owner_id=p_user_id or (c.status='published' and c.visibility='public') or
    (c.status='published' and c.visibility='friends' and private.are_friends(c.owner_id,p_user_id)) or
    exists(select 1 from public.nexora_campaign_attempts a where a.campaign_id=c.id and a.participant_id=p_user_id)
  ));
$$;
revoke all on function private.can_view_campaign(uuid,uuid) from public, anon;
grant execute on function private.can_view_campaign(uuid,uuid) to authenticated;
create policy campaigns_read_accessible on public.nexora_campaigns for select to authenticated using (private.can_view_campaign(id,(select auth.uid())));
create policy campaigns_update_owner on public.nexora_campaigns for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create policy questions_read_accessible on public.nexora_campaign_questions for select to authenticated using (private.can_view_campaign(campaign_id,(select auth.uid())));
create policy attempts_read_participant_or_creator on public.nexora_campaign_attempts for select to authenticated using (participant_id=(select auth.uid()) or exists(select 1 from public.nexora_campaigns c where c.id=campaign_id and c.owner_id=(select auth.uid())));
create policy answers_read_participant_or_creator on public.nexora_campaign_answers for select to authenticated using (
  exists(select 1 from public.nexora_campaign_attempts a where a.id=attempt_id and a.participant_id=(select auth.uid())) or
  exists(select 1 from public.nexora_campaign_attempts a join public.nexora_campaigns c on c.id=a.campaign_id where a.id=attempt_id and c.owner_id=(select auth.uid()))
);

create or replace function private.is_conversation_member(p_conversation_id uuid,p_profile_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.nexora_conversation_members m where m.conversation_id=p_conversation_id and m.profile_id=p_profile_id)
    and not exists(select 1 from public.nexora_conversation_members other join public.nexora_blocks b on (b.blocker_id=p_profile_id and b.blocked_id=other.profile_id) or (b.blocker_id=other.profile_id and b.blocked_id=p_profile_id) where other.conversation_id=p_conversation_id and other.profile_id<>p_profile_id);
$$;
revoke all on function private.is_conversation_member(uuid,uuid) from public, anon;
grant execute on function private.is_conversation_member(uuid,uuid) to authenticated;
create or replace function private.is_conversation_admin(p_conversation_id uuid,p_profile_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.nexora_conversation_members m where m.conversation_id=p_conversation_id and m.profile_id=p_profile_id and m.role in ('owner','admin'));
$$;
revoke all on function private.is_conversation_admin(uuid,uuid) from public, anon;
grant execute on function private.is_conversation_admin(uuid,uuid) to authenticated;
create policy conversations_read_member on public.nexora_conversations for select to authenticated using (private.is_conversation_member(id,(select auth.uid())));
create policy conversations_insert_creator on public.nexora_conversations for insert to authenticated with check (created_by=(select auth.uid()));
create policy conversations_update_creator on public.nexora_conversations for update to authenticated using (created_by=(select auth.uid())) with check (created_by=(select auth.uid()));
create policy conversation_members_read_member on public.nexora_conversation_members for select to authenticated using (private.is_conversation_member(conversation_id,(select auth.uid())));
create policy conversation_members_insert_self_or_creator on public.nexora_conversation_members for insert to authenticated with check (profile_id=(select auth.uid()) or exists(select 1 from public.nexora_conversations c where c.id=conversation_id and c.created_by=(select auth.uid())));
create policy conversation_members_update_self on public.nexora_conversation_members for update to authenticated using (profile_id=(select auth.uid())) with check (profile_id=(select auth.uid()));
create policy conversation_members_delete_self_or_owner on public.nexora_conversation_members for delete to authenticated using (profile_id=(select auth.uid()) or private.is_conversation_admin(conversation_id,(select auth.uid())));
create policy messages_read_member on public.nexora_messages for select to authenticated using (exists(select 1 from public.nexora_conversation_members m where m.conversation_id=conversation_id and m.profile_id=(select auth.uid())));
create policy messages_insert_member on public.nexora_messages for insert to authenticated with check (sender_id=(select auth.uid()) and exists(select 1 from public.nexora_conversation_members m where m.conversation_id=conversation_id and m.profile_id=(select auth.uid())));
create policy messages_update_sender on public.nexora_messages for update to authenticated using (sender_id=(select auth.uid())) with check (sender_id=(select auth.uid()) and private.is_conversation_member(conversation_id,(select auth.uid())));
create policy messages_delete_sender on public.nexora_messages for delete to authenticated using (sender_id=(select auth.uid()));
create policy attachments_read_member on public.nexora_message_attachments for select to authenticated using (exists(select 1 from public.nexora_messages msg join public.nexora_conversation_members m on m.conversation_id=msg.conversation_id where msg.id=message_id and m.profile_id=(select auth.uid())));
create policy attachments_insert_sender on public.nexora_message_attachments for insert to authenticated with check (exists(select 1 from public.nexora_messages msg where msg.id=message_id and msg.sender_id=(select auth.uid())));
create policy attachments_delete_sender on public.nexora_message_attachments for delete to authenticated using (exists(select 1 from public.nexora_messages msg where msg.id=message_id and msg.sender_id=(select auth.uid())));
create policy reactions_read_member on public.nexora_message_reactions for select to authenticated using (exists(select 1 from public.nexora_messages msg join public.nexora_conversation_members m on m.conversation_id=msg.conversation_id where msg.id=message_id and m.profile_id=(select auth.uid())));
create policy reactions_insert_self on public.nexora_message_reactions for insert to authenticated with check (profile_id=(select auth.uid()) and exists(select 1 from public.nexora_messages msg join public.nexora_conversation_members m on m.conversation_id=msg.conversation_id where msg.id=message_id and m.profile_id=(select auth.uid())));
create policy reactions_delete_self on public.nexora_message_reactions for delete to authenticated using (profile_id=(select auth.uid()));
create policy message_requests_read_participant on public.nexora_message_requests for select to authenticated using (sender_id=(select auth.uid()) or recipient_id=(select auth.uid()));
create policy message_requests_insert_sender on public.nexora_message_requests for insert to authenticated with check (sender_id=(select auth.uid()) and not exists(select 1 from public.nexora_blocks b where (b.blocker_id=sender_id and b.blocked_id=recipient_id) or (b.blocker_id=recipient_id and b.blocked_id=sender_id)));
create policy message_requests_update_recipient on public.nexora_message_requests for update to authenticated using (recipient_id=(select auth.uid())) with check (recipient_id=(select auth.uid()));
create policy notifications_read_recipient on public.nexora_notifications for select to authenticated using (recipient_id=(select auth.uid()));
create policy notifications_update_recipient on public.nexora_notifications for update to authenticated using (recipient_id=(select auth.uid())) with check (recipient_id=(select auth.uid()));
create policy reports_read_own on public.nexora_reports for select to authenticated using (reporter_id=(select auth.uid()));
create policy reports_insert_own on public.nexora_reports for insert to authenticated with check (reporter_id=(select auth.uid()));

-- Realtime is used for presence, typing and newly inserted messages; message history remains paginated in Postgres.

create or replace function private.join_campaign_by_code(p_join_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_campaign_id uuid; v_attempt jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if (select count(*) from private.campaign_code_attempts a where a.profile_id=auth.uid() and a.attempted_at>now()-interval '15 minutes')>=10 then raise exception 'Too many code attempts. Try again in 15 minutes.'; end if;
  insert into private.campaign_code_attempts(profile_id) values(auth.uid());
  select s.campaign_id into v_campaign_id
  from private.campaign_secrets s
  join public.nexora_campaigns c on c.id=s.campaign_id
  where s.join_code_hash=encode(extensions.digest(upper(trim(coalesce(p_join_code,''))),'sha256'),'hex')
    and c.status='published';
  if v_campaign_id is null then raise exception 'The campaign code is invalid.'; end if;
  v_attempt := private.start_campaign_attempt(v_campaign_id,p_join_code);
  return v_attempt || jsonb_build_object('campaign_id',v_campaign_id);
end;
$$;
revoke all on function private.join_campaign_by_code(text) from public, anon;
grant execute on function private.join_campaign_by_code(text) to authenticated;
create or replace function public.join_campaign_by_code(p_join_code text)
returns jsonb language sql security invoker set search_path = '' as $$ select private.join_campaign_by_code(p_join_code); $$;
revoke all on function public.join_campaign_by_code(text) from public, anon;
grant execute on function public.join_campaign_by_code(text) to authenticated;

create or replace function private.update_private_profile(p_birth_date date,p_birth_date_visibility text,p_birthday_visible boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_age integer; v_birth_date date;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select birth_date into v_birth_date from private.profile_private_details where profile_id=auth.uid();
  v_birth_date:=coalesce(p_birth_date,v_birth_date);
  if v_birth_date is null then raise exception 'Date of birth is required.'; end if;
  v_age := date_part('year',age(current_date,v_birth_date));
  if v_age < 13 then raise exception 'Nexora is available to people aged 13 and over.'; end if;
  if v_age > 120 then raise exception 'Enter a valid date of birth.'; end if;
  if coalesce(p_birth_date_visibility,'private') not in ('private','friends') then raise exception 'Date of birth must remain private or friends-only.'; end if;
  insert into private.profile_private_details(profile_id,birth_date,birth_date_visibility,birthday_visible,age_band)
  values(auth.uid(),v_birth_date,coalesce(p_birth_date_visibility,'private'),coalesce(p_birthday_visible,false),case when v_age < 18 then 'teen' else 'adult' end)
  on conflict(profile_id) do update set birth_date=excluded.birth_date,birth_date_visibility=excluded.birth_date_visibility,birthday_visible=excluded.birthday_visible,age_band=excluded.age_band;
  update public.nexora_profiles set stranger_message_policy=case when v_age < 18 then 'friends' else stranger_message_policy end where id=auth.uid();
  return true;
end;
$$;
revoke all on function private.update_private_profile(date,text,boolean) from public, anon;
grant execute on function private.update_private_profile(date,text,boolean) to authenticated;
create or replace function public.update_private_profile(p_birth_date date,p_birth_date_visibility text default 'private',p_birthday_visible boolean default false)
returns boolean language sql security invoker set search_path = '' as $$ select private.update_private_profile(p_birth_date,p_birth_date_visibility,p_birthday_visible); $$;
revoke all on function public.update_private_profile(date,text,boolean) from public, anon;
grant execute on function public.update_private_profile(date,text,boolean) to authenticated;

-- Only publish a creator's results after an explicit release or scheduled release time.
create or replace function private.get_campaign_result(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_attempt public.nexora_campaign_attempts%rowtype; v_campaign public.nexora_campaigns%rowtype; v_score integer; v_max integer; v_correct integer;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_attempt from public.nexora_campaign_attempts where id=p_attempt_id and participant_id=auth.uid();
  if not found then raise exception 'Attempt not found.'; end if;
  select * into v_campaign from public.nexora_campaigns where id=v_attempt.campaign_id;
  if v_attempt.status='completed' and not v_attempt.result_released and v_campaign.results_release='scheduled' and v_campaign.results_release_at <= now() then
    update public.nexora_campaign_attempts set result_released=true where campaign_id=v_attempt.campaign_id and status='completed';
    v_attempt.result_released := true;
  end if;
  select score,max_score,correct_count into v_score,v_max,v_correct from private.campaign_attempt_results where attempt_id=p_attempt_id;
  return jsonb_build_object('status',v_attempt.status,'result_released',v_attempt.result_released,'score',case when v_attempt.result_released then v_score else null end,'max_score',case when v_attempt.result_released then v_max else null end,'correct_count',case when v_attempt.result_released then v_correct else null end);
end;
$$;
revoke all on function private.get_campaign_result(uuid) from public, anon;
grant execute on function private.get_campaign_result(uuid) to authenticated;
create or replace function public.get_campaign_result(p_attempt_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$ select private.get_campaign_result(p_attempt_id); $$;
revoke all on function public.get_campaign_result(uuid) from public, anon;
grant execute on function public.get_campaign_result(uuid) to authenticated;

-- Add only the tables used for authenticated creator/participant live updates.
do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='nexora_campaign_attempts') then
      alter publication supabase_realtime add table public.nexora_campaign_attempts;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='nexora_campaign_answers') then
      alter publication supabase_realtime add table public.nexora_campaign_answers;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='nexora_messages') then
      alter publication supabase_realtime add table public.nexora_messages;
    end if;
  end if;
end $$;

create or replace function private.complete_profile(p_username text,p_display_name text,p_bio text,p_birth_date date,p_birth_date_visibility text,p_birthday_visible boolean,p_locale text,p_interests jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_age integer; v_interest text;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if p_username !~ '^[a-z0-9_]{3,24}$' then raise exception 'Username must be 3–24 characters using lowercase letters, numbers or underscores.'; end if;
  if nullif(trim(p_display_name),'') is null or char_length(p_display_name)>80 then raise exception 'Enter a display name of up to 80 characters.'; end if;
  if char_length(coalesce(p_bio,''))>240 then raise exception 'Bio must be 240 characters or fewer.'; end if;
  if p_locale not in ('en','ur','roman') then raise exception 'Choose a supported language.'; end if;
  if jsonb_typeof(p_interests)<>'array' or jsonb_array_length(p_interests)>20 then raise exception 'Choose up to 20 interests.'; end if;
  if p_birth_date is null then raise exception 'Date of birth is required.'; end if;
  v_age := date_part('year',age(current_date,p_birth_date));
  if v_age < 13 then raise exception 'Nexora is available to people aged 13 and over.'; end if;
  if v_age > 120 then raise exception 'Enter a valid date of birth.'; end if;
  if coalesce(p_birth_date_visibility,'private') not in ('private','friends') then raise exception 'Date of birth must remain private or friends-only.'; end if;
  if exists(select 1 from public.nexora_profiles p where p.username=p_username and p.id<>auth.uid()) then raise exception 'That username is already taken.'; end if;
  update public.nexora_profiles set username=p_username,display_name=trim(p_display_name),bio=coalesce(trim(p_bio),''),locale=p_locale,onboarding_completed=true,profile_visibility='public',discoverable=true,
    stranger_message_policy=case when v_age<18 then 'friends' else 'requests' end
  where id=auth.uid();
  insert into private.profile_private_details(profile_id,birth_date,birth_date_visibility,birthday_visible,age_band)
  values(auth.uid(),p_birth_date,p_birth_date_visibility,coalesce(p_birthday_visible,false),case when v_age<18 then 'teen' else 'adult' end)
  on conflict(profile_id) do update set birth_date=excluded.birth_date,birth_date_visibility=excluded.birth_date_visibility,birthday_visible=excluded.birthday_visible,age_band=excluded.age_band;
  delete from public.nexora_profile_interests where profile_id=auth.uid();
  for v_interest in select distinct left(trim(value),40) from jsonb_array_elements_text(p_interests) where nullif(trim(value),'') is not null loop
    insert into public.nexora_profile_interests(profile_id,interest) values(auth.uid(),v_interest) on conflict do nothing;
  end loop;
  return true;
end;
$$;
revoke all on function private.complete_profile(text,text,text,date,text,boolean,text,jsonb) from public, anon;
grant execute on function private.complete_profile(text,text,text,date,text,boolean,text,jsonb) to authenticated;
create or replace function public.complete_profile(p_username text,p_display_name text,p_bio text,p_birth_date date,p_birth_date_visibility text,p_birthday_visible boolean,p_locale text,p_interests jsonb)
returns boolean language sql security invoker set search_path = '' as $$ select private.complete_profile(p_username,p_display_name,p_bio,p_birth_date,p_birth_date_visibility,p_birthday_visible,p_locale,p_interests); $$;
revoke all on function public.complete_profile(text,text,text,date,text,boolean,text,jsonb) from public, anon;
grant execute on function public.complete_profile(text,text,text,date,text,boolean,text,jsonb) to authenticated;

create or replace function private.enforce_teen_messaging_defaults()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from private.profile_private_details d where d.profile_id=new.id and d.age_band='teen') then
    new.stranger_message_policy := 'friends';
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_teen_messaging_defaults() from public, anon, authenticated;
create trigger enforce_teen_messaging_defaults_before_update before update of stranger_message_policy on public.nexora_profiles for each row execute function private.enforce_teen_messaging_defaults();

create or replace function private.send_friend_request(p_target_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_policy text; v_request_id uuid;
begin
  if auth.uid() is null or p_target_id=auth.uid() then raise exception 'Invalid friend request.'; end if;
  if not exists(select 1 from public.nexora_profiles p where p.id=auth.uid() and p.onboarding_completed) then raise exception 'Complete your profile before adding friends.'; end if;
  if exists(select 1 from public.nexora_blocks b where (b.blocker_id=auth.uid() and b.blocked_id=p_target_id) or (b.blocker_id=p_target_id and b.blocked_id=auth.uid())) then raise exception 'This profile is not available.'; end if;
  select friend_request_policy into v_policy from public.nexora_profiles where id=p_target_id and discoverable=true;
  if not found then raise exception 'Profile not found.'; end if;
  if v_policy='nobody' then raise exception 'This person is not accepting friend requests.'; end if;
  if (select count(*) from public.nexora_friendships f where f.requester_id=auth.uid() and f.created_at>now()-interval '24 hours')>=20 then raise exception 'Friend request limit reached. Try again tomorrow.'; end if;
  if v_policy='friends_of_friends' and not exists(
    select 1 from public.nexora_friendships a, public.nexora_friendships b
    where a.status='accepted' and b.status='accepted'
      and ((a.requester_id=auth.uid() and a.addressee_id=b.requester_id) or (a.requester_id=auth.uid() and a.addressee_id=b.addressee_id) or (a.addressee_id=auth.uid() and a.requester_id=b.requester_id) or (a.addressee_id=auth.uid() and a.requester_id=b.addressee_id))
      and ((b.requester_id=p_target_id and b.addressee_id in (a.requester_id,a.addressee_id)) or (b.addressee_id=p_target_id and b.requester_id in (a.requester_id,a.addressee_id)))
  ) then raise exception 'A mutual friend is required to send a request.'; end if;
  if private.are_friends(auth.uid(),p_target_id) then raise exception 'You are already friends.'; end if;
  if exists(select 1 from public.nexora_friendships f where f.status='pending' and ((f.requester_id=auth.uid() and f.addressee_id=p_target_id) or (f.requester_id=p_target_id and f.addressee_id=auth.uid()))) then raise exception 'A friend request is already pending.'; end if;
  select id into v_request_id from public.nexora_friendships where requester_id=auth.uid() and addressee_id=p_target_id and status='rejected' for update;
  if v_request_id is not null then update public.nexora_friendships set status='pending',updated_at=now() where id=v_request_id;
  else insert into public.nexora_friendships(requester_id,addressee_id,status) values(auth.uid(),p_target_id,'pending') returning id into v_request_id; end if;
  insert into public.nexora_notifications(recipient_id,actor_id,notification_type,entity_id) values(p_target_id,auth.uid(),'friend_request',v_request_id);
  return v_request_id;
end;
$$;
revoke all on function private.send_friend_request(uuid) from public, anon;
grant execute on function private.send_friend_request(uuid) to authenticated;
create or replace function public.send_friend_request(p_target_id uuid)
returns uuid language sql security invoker set search_path = '' as $$ select private.send_friend_request(p_target_id); $$;
revoke all on function public.send_friend_request(uuid) from public, anon;
grant execute on function public.send_friend_request(uuid) to authenticated;

create or replace function private.open_direct_conversation(p_recipient_id uuid,p_initial_message text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid:=auth.uid(); v_is_friend boolean; v_policy text; v_conversation_id uuid; v_request_id uuid;
begin
  if v_user is null or p_recipient_id=v_user then raise exception 'Invalid recipient.'; end if;
  if not exists(select 1 from public.nexora_profiles p where p.id=v_user and p.onboarding_completed) then raise exception 'Complete your profile before messaging.'; end if;
  if exists(select 1 from public.nexora_blocks b where (b.blocker_id=v_user and b.blocked_id=p_recipient_id) or (b.blocker_id=p_recipient_id and b.blocked_id=v_user)) then raise exception 'This person is not available for messaging.'; end if;
  v_is_friend:=private.are_friends(v_user,p_recipient_id);
  if exists(select 1 from private.profile_private_details d where d.profile_id=v_user and d.age_band='teen') and not v_is_friend then raise exception 'Teen accounts can message accepted friends only.'; end if;
  select stranger_message_policy into v_policy from public.nexora_profiles where id=p_recipient_id;
  if not found then raise exception 'Profile not found.'; end if;
  if not v_is_friend and v_policy='friends' then raise exception 'This person only accepts messages from friends.'; end if;
  if not v_is_friend and v_policy='nobody' then raise exception 'This person is not accepting messages.'; end if;
  if not v_is_friend and v_policy='requests' then
    if exists(select 1 from public.nexora_message_requests r where r.sender_id=v_user and r.recipient_id=p_recipient_id and r.status='pending') then raise exception 'A message request is already pending.'; end if;
    if (select count(*) from public.nexora_message_requests r where r.sender_id=v_user and r.created_at>now()-interval '1 hour')>=10 then raise exception 'Message request limit reached. Try again later.'; end if;
    if nullif(trim(coalesce(p_initial_message,'')),'') is null then raise exception 'Write a short introduction to send a message request.'; end if;
    insert into public.nexora_message_requests(sender_id,recipient_id,initial_message) values(v_user,p_recipient_id,left(trim(p_initial_message),2000)) returning id into v_request_id;
    insert into public.nexora_notifications(recipient_id,actor_id,notification_type,entity_id) values(p_recipient_id,v_user,'message_request',v_request_id);
    return jsonb_build_object('request_id',v_request_id,'request_sent',true);
  end if;
  select c.id into v_conversation_id from public.nexora_conversations c
  where c.conversation_type='direct'
    and exists(select 1 from public.nexora_conversation_members m where m.conversation_id=c.id and m.profile_id=v_user)
    and exists(select 1 from public.nexora_conversation_members m where m.conversation_id=c.id and m.profile_id=p_recipient_id)
  limit 1;
  if v_conversation_id is null then
    insert into public.nexora_conversations(conversation_type,created_by) values('direct',v_user) returning id into v_conversation_id;
    insert into public.nexora_conversation_members(conversation_id,profile_id,role) values(v_conversation_id,v_user,'owner'),(v_conversation_id,p_recipient_id,'member');
  end if;
  return jsonb_build_object('conversation_id',v_conversation_id,'request_sent',false);
end;
$$;
revoke all on function private.open_direct_conversation(uuid,text) from public, anon;
grant execute on function private.open_direct_conversation(uuid,text) to authenticated;
create or replace function public.open_direct_conversation(p_recipient_id uuid,p_initial_message text default null)
returns jsonb language sql security invoker set search_path = '' as $$ select private.open_direct_conversation(p_recipient_id,p_initial_message); $$;
revoke all on function public.open_direct_conversation(uuid,text) from public, anon;
grant execute on function public.open_direct_conversation(uuid,text) to authenticated;

create or replace function private.get_public_birthday(p_profile_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case when d.birthday_visible and d.age_band='adult' and (
    d.birth_date_visibility='public' or (d.birth_date_visibility='friends' and private.are_friends(auth.uid(),p_profile_id))
  ) then to_char(d.birth_date,'Mon DD') else null end
  from private.profile_private_details d where d.profile_id=p_profile_id;
$$;
revoke all on function private.get_public_birthday(uuid) from public, anon;
grant execute on function private.get_public_birthday(uuid) to authenticated;
create or replace function public.get_public_birthday(p_profile_id uuid)
returns text language sql security invoker set search_path = '' as $$ select private.get_public_birthday(p_profile_id); $$;
revoke all on function public.get_public_birthday(uuid) from public, anon;
grant execute on function public.get_public_birthday(uuid) to authenticated;

create or replace function private.accept_message_request(p_request_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_request public.nexora_message_requests%rowtype; v_conversation_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_request from public.nexora_message_requests where id=p_request_id and recipient_id=auth.uid() and status='pending' for update;
  if not found then raise exception 'Message request not found.'; end if;
  if exists(select 1 from public.nexora_blocks b where (b.blocker_id=v_request.sender_id and b.blocked_id=auth.uid()) or (b.blocker_id=auth.uid() and b.blocked_id=v_request.sender_id)) then raise exception 'This message request is no longer available.'; end if;
  insert into public.nexora_conversations(conversation_type,created_by) values('direct',auth.uid()) returning id into v_conversation_id;
  insert into public.nexora_conversation_members(conversation_id,profile_id,role) values(v_conversation_id,auth.uid(),'owner'),(v_conversation_id,v_request.sender_id,'member');
  insert into public.nexora_messages(conversation_id,sender_id,body,message_type) values(v_conversation_id,v_request.sender_id,v_request.initial_message,'text');
  update public.nexora_message_requests set status='accepted',updated_at=now() where id=p_request_id;
  return v_conversation_id;
end;
$$;
revoke all on function private.accept_message_request(uuid) from public, anon;
grant execute on function private.accept_message_request(uuid) to authenticated;
create or replace function public.accept_message_request(p_request_id uuid)
returns uuid language sql security invoker set search_path = '' as $$ select private.accept_message_request(p_request_id); $$;
revoke all on function public.accept_message_request(uuid) from public, anon;
grant execute on function public.accept_message_request(uuid) to authenticated;

create or replace function private.create_group_conversation(p_title text,p_member_ids uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_conversation_id uuid; v_member uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if not exists(select 1 from public.nexora_profiles p where p.id=auth.uid() and p.onboarding_completed) then raise exception 'Complete your profile before creating a group.'; end if;
  if nullif(trim(p_title),'') is null or char_length(p_title)>80 then raise exception 'Group name must be 1–80 characters.'; end if;
  if coalesce(array_length(p_member_ids,1),0)<2 or array_length(p_member_ids,1)>49 then raise exception 'A group needs 2–49 other members.'; end if;
  if exists(select 1 from unnest(p_member_ids) as members(member_id) where members.member_id=auth.uid()) then raise exception 'Do not include yourself in the member list.'; end if;
  if exists(select 1 from unnest(p_member_ids) as members(member_id) where not private.are_friends(auth.uid(),members.member_id)) then raise exception 'Group members must be accepted friends.'; end if;
  if exists(select 1 from unnest(p_member_ids) as members(member_id) join public.nexora_blocks b on (b.blocker_id=auth.uid() and b.blocked_id=members.member_id) or (b.blocker_id=members.member_id and b.blocked_id=auth.uid())) then raise exception 'A blocked profile cannot be added.'; end if;
  insert into public.nexora_conversations(conversation_type,title,created_by) values('group',trim(p_title),auth.uid()) returning id into v_conversation_id;
  insert into public.nexora_conversation_members(conversation_id,profile_id,role) values(v_conversation_id,auth.uid(),'owner');
  foreach v_member in array p_member_ids loop insert into public.nexora_conversation_members(conversation_id,profile_id,role) values(v_conversation_id,v_member,'member'); end loop;
  return v_conversation_id;
end;
$$;
revoke all on function private.create_group_conversation(text,uuid[]) from public, anon;
grant execute on function private.create_group_conversation(text,uuid[]) to authenticated;
create or replace function public.create_group_conversation(p_title text,p_member_ids uuid[])
returns uuid language sql security invoker set search_path = '' as $$ select private.create_group_conversation(p_title,p_member_ids); $$;
revoke all on function public.create_group_conversation(text,uuid[]) from public, anon;
grant execute on function public.create_group_conversation(text,uuid[]) to authenticated;

create or replace function private.set_message_pinned(p_message_id uuid,p_pinned boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_conversation_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select conversation_id into v_conversation_id from public.nexora_messages where id=p_message_id;
  if v_conversation_id is null or not private.is_conversation_member(v_conversation_id,auth.uid()) then raise exception 'Message not found.'; end if;
  update public.nexora_messages set pinned_at=case when p_pinned then now() else null end where id=p_message_id;
  return true;
end;
$$;
revoke all on function private.set_message_pinned(uuid,boolean) from public, anon;
grant execute on function private.set_message_pinned(uuid,boolean) to authenticated;
create or replace function public.set_message_pinned(p_message_id uuid,p_pinned boolean)
returns boolean language sql security invoker set search_path = '' as $$ select private.set_message_pinned(p_message_id,p_pinned); $$;
revoke all on function public.set_message_pinned(uuid,boolean) from public, anon;
grant execute on function public.set_message_pinned(uuid,boolean) to authenticated;

create or replace function private.get_campaign_review(p_attempt_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_attempt public.nexora_campaign_attempts%rowtype; v_campaign public.nexora_campaigns%rowtype; v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_attempt from public.nexora_campaign_attempts where id=p_attempt_id and participant_id=auth.uid();
  if not found then raise exception 'Attempt not found.'; end if;
  if not v_attempt.result_released then raise exception 'Results have not been released.'; end if;
  select * into v_campaign from public.nexora_campaigns where id=v_attempt.campaign_id;
  if v_campaign.result_mode<>'full_review' then raise exception 'The creator did not enable answer review.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'question_id',q.id,'prompt',q.prompt,'question_type',q.question_type,'points',q.points,'options',q.options,
    'selected_options',coalesce(a.selected_options,'[]'::jsonb),'correct_options',k.correct_options,
    'is_correct',case when q.question_type='short_text' then lower(trim(coalesce(a.selected_options->>0,'')))=lower(trim(coalesce(k.correct_options->>0,''))) else to_jsonb(array(select jsonb_array_elements_text(coalesce(a.selected_options,'[]'::jsonb)) order by 1))=to_jsonb(array(select jsonb_array_elements_text(k.correct_options) order by 1)) end
  ) order by q.position),'[]'::jsonb) into v_result
  from public.nexora_campaign_questions q join private.campaign_answer_keys k on k.question_id=q.id
  left join public.nexora_campaign_answers a on a.question_id=q.id and a.attempt_id=p_attempt_id
  where q.campaign_id=v_attempt.campaign_id;
  return v_result;
end;
$$;
revoke all on function private.get_campaign_review(uuid) from public, anon;
grant execute on function private.get_campaign_review(uuid) to authenticated;
create or replace function public.get_campaign_review(p_attempt_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$ select private.get_campaign_review(p_attempt_id); $$;
revoke all on function public.get_campaign_review(uuid) from public, anon;
grant execute on function public.get_campaign_review(uuid) to authenticated;

create or replace function private.get_creator_campaign_results(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_results jsonb;
begin
  if auth.uid() is null or not exists(select 1 from public.nexora_campaigns c where c.id=p_campaign_id and c.owner_id=auth.uid()) then raise exception 'Only the campaign creator can view these results.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('attempt_id',a.id,'participant_id',a.participant_id,'status',a.status,'score',r.score,'max_score',r.max_score,'correct_count',r.correct_count,'result_released',a.result_released) order by a.started_at desc),'[]'::jsonb)
  into v_results from public.nexora_campaign_attempts a left join private.campaign_attempt_results r on r.attempt_id=a.id where a.campaign_id=p_campaign_id;
  return v_results;
end;
$$;
revoke all on function private.get_creator_campaign_results(uuid) from public, anon;
grant execute on function private.get_creator_campaign_results(uuid) to authenticated;
create or replace function public.get_creator_campaign_results(p_campaign_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$ select private.get_creator_campaign_results(p_campaign_id); $$;
revoke all on function public.get_creator_campaign_results(uuid) from public, anon;
grant execute on function public.get_creator_campaign_results(uuid) to authenticated;

create or replace function private.get_campaign_leaderboard(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_campaign public.nexora_campaigns%rowtype; v_rows jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  select * into v_campaign from public.nexora_campaigns where id=p_campaign_id and status='published';
  if not found then raise exception 'Campaign not found.'; end if;
  if v_campaign.result_mode<>'leaderboard' or v_campaign.leaderboard_visibility='hidden' then raise exception 'The creator has not enabled a leaderboard.'; end if;
  if v_campaign.leaderboard_visibility='creator' and v_campaign.owner_id<>auth.uid() then raise exception 'Leaderboard is private to the creator.'; end if;
  if v_campaign.leaderboard_visibility='participants' and not exists(select 1 from public.nexora_campaign_attempts a where a.campaign_id=p_campaign_id and a.participant_id=auth.uid()) then raise exception 'Only campaign participants can view this leaderboard.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('rank',ranked.rank,'participant_id',ranked.participant_id,'display_name',ranked.display_name,'score',ranked.score,'max_score',ranked.max_score) order by ranked.rank),'[]'::jsonb)
  into v_rows from (
    select row_number() over(order by r.score desc,a.submitted_at asc,a.id) as rank,a.participant_id,
      case when p.profile_visibility='public' or private.are_friends(auth.uid(),p.id) then p.display_name else 'Anonymous participant' end as display_name,
      r.score,r.max_score
    from public.nexora_campaign_attempts a join private.campaign_attempt_results r on r.attempt_id=a.id
    join public.nexora_profiles p on p.id=a.participant_id
    where a.campaign_id=p_campaign_id and a.status='completed' and a.result_released=true
  ) ranked;
  return v_rows;
end;
$$;
revoke all on function private.get_campaign_leaderboard(uuid) from public, anon;
grant execute on function private.get_campaign_leaderboard(uuid) to authenticated;
create or replace function public.get_campaign_leaderboard(p_campaign_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$ select private.get_campaign_leaderboard(p_campaign_id); $$;
revoke all on function public.get_campaign_leaderboard(uuid) from public, anon;
grant execute on function public.get_campaign_leaderboard(uuid) to authenticated;

create or replace function private.get_private_profile_settings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('birthday_visible',d.birthday_visible,'birth_date_visibility',d.birth_date_visibility)
  from private.profile_private_details d where d.profile_id=auth.uid();
$$;
revoke all on function private.get_private_profile_settings() from public, anon;
grant execute on function private.get_private_profile_settings() to authenticated;
create or replace function public.get_private_profile_settings()
returns jsonb language sql security invoker set search_path = '' as $$ select private.get_private_profile_settings(); $$;
revoke all on function public.get_private_profile_settings() from public, anon;
grant execute on function public.get_private_profile_settings() to authenticated;

create or replace function private.update_public_profile(p_username text,p_display_name text,p_bio text,p_locale text,p_interests jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_user uuid:=auth.uid(); v_interest text;
begin
  if v_user is null then raise exception 'Authentication required.'; end if;
  if not exists(select 1 from public.nexora_profiles where id=v_user and onboarding_completed) then raise exception 'Complete onboarding first.'; end if;
  if p_username !~ '^[a-z0-9_]{3,24}$' then raise exception 'Username must be 3–24 lowercase letters, numbers or underscores.'; end if;
  if nullif(trim(p_display_name),'') is null or char_length(p_display_name)>80 then raise exception 'Display name must be 1–80 characters.'; end if;
  if char_length(coalesce(p_bio,''))>240 then raise exception 'Bio is limited to 240 characters.'; end if;
  if p_locale not in ('en','ur','roman') then raise exception 'Invalid language.'; end if;
  if exists(select 1 from public.nexora_profiles where username=p_username and id<>v_user) then raise exception 'That username is already taken.'; end if;
  if jsonb_typeof(coalesce(p_interests,'[]'::jsonb))<>'array' or jsonb_array_length(coalesce(p_interests,'[]'::jsonb))>20 then raise exception 'Choose up to 20 interests.'; end if;
  update public.nexora_profiles set username=p_username,display_name=trim(p_display_name),bio=coalesce(trim(p_bio),''),locale=p_locale where id=v_user;
  delete from public.nexora_profile_interests where profile_id=v_user;
  for v_interest in select distinct left(trim(value),40) from jsonb_array_elements_text(coalesce(p_interests,'[]'::jsonb)) where nullif(trim(value),'') is not null loop
    insert into public.nexora_profile_interests(profile_id,interest) values(v_user,v_interest) on conflict do nothing;
  end loop;
  return true;
end;
$$;
revoke all on function private.update_public_profile(text,text,text,text,jsonb) from public, anon;
grant execute on function private.update_public_profile(text,text,text,text,jsonb) to authenticated;
create or replace function public.update_public_profile(p_username text,p_display_name text,p_bio text,p_locale text,p_interests jsonb)
returns boolean language sql security invoker set search_path = '' as $$ select private.update_public_profile(p_username,p_display_name,p_bio,p_locale,p_interests); $$;
revoke all on function public.update_public_profile(text,text,text,text,jsonb) from public, anon;
grant execute on function public.update_public_profile(text,text,text,text,jsonb) to authenticated;
