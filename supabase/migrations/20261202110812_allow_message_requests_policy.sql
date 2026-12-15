-- Adults may use message requests, as selected by the onboarding RPC and settings UI.
-- Teen accounts remain protected by the existing friends-only database trigger.
alter table public.nexora_profiles
  drop constraint if exists nexora_profiles_stranger_message_policy_check;

alter table public.nexora_profiles
  add constraint nexora_profiles_stranger_message_policy_check
  check (stranger_message_policy in ('everyone', 'friends', 'requests', 'nobody'));

comment on constraint nexora_profiles_stranger_message_policy_check on public.nexora_profiles
  is 'Supported stranger messaging modes; teen profiles are still forced to friends-only by the database trigger.';
