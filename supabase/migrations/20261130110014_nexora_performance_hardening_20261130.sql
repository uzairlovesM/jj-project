-- Nexora-only performance hardening. Existing legacy tables and policies are not modified.

-- Cover foreign-key lookups that are not already the leading column of a valid index.
create index if not exists nexora_blocks_blocked_id_idx on public.nexora_blocks(blocked_id);
create index if not exists nexora_campaign_answers_question_id_idx on public.nexora_campaign_answers(question_id);
create index if not exists nexora_conversations_created_by_idx on public.nexora_conversations(created_by);
create index if not exists nexora_followers_followed_id_idx on public.nexora_followers(followed_id);
create index if not exists nexora_friend_group_members_profile_id_idx on public.nexora_friend_group_members(profile_id);
create index if not exists nexora_friend_groups_owner_id_idx on public.nexora_friend_groups(owner_id);
create index if not exists nexora_message_attachments_message_id_idx on public.nexora_message_attachments(message_id);
create index if not exists nexora_message_reactions_profile_id_idx on public.nexora_message_reactions(profile_id);
create index if not exists nexora_message_requests_recipient_id_idx on public.nexora_message_requests(recipient_id);
create index if not exists nexora_message_requests_sender_id_idx on public.nexora_message_requests(sender_id);
create index if not exists nexora_messages_reply_to_id_idx on public.nexora_messages(reply_to_id);
create index if not exists nexora_messages_sender_id_idx on public.nexora_messages(sender_id);
create index if not exists nexora_notifications_actor_id_idx on public.nexora_notifications(actor_id);
create index if not exists nexora_reports_campaign_id_idx on public.nexora_reports(campaign_id);
create index if not exists nexora_reports_message_id_idx on public.nexora_reports(message_id);
create index if not exists nexora_reports_reported_profile_id_idx on public.nexora_reports(reported_profile_id);
create index if not exists nexora_reports_reporter_id_idx on public.nexora_reports(reporter_id);
create index if not exists campaign_code_attempts_profile_id_idx on private.campaign_code_attempts(profile_id);

-- Avoid duplicate permissive SELECT policies caused by FOR ALL write policies.
-- Keep read access and write access as separate, least-privilege operations.
drop policy if exists friend_group_members_write_owner on public.nexora_friend_group_members;
create policy friend_group_members_insert_owner
on public.nexora_friend_group_members for insert to authenticated
with check (
  exists (select 1 from public.nexora_friend_groups g
          where g.id = nexora_friend_group_members.group_id and g.owner_id = (select auth.uid()))
  and exists (select 1 from public.nexora_profiles p
              where p.id = (select auth.uid()) and p.onboarding_completed)
  and (profile_id = (select auth.uid()) or private.are_friends((select auth.uid()), profile_id))
);
create policy friend_group_members_update_owner
on public.nexora_friend_group_members for update to authenticated
using (
  exists (select 1 from public.nexora_friend_groups g
          where g.id = nexora_friend_group_members.group_id and g.owner_id = (select auth.uid()))
)
with check (
  exists (select 1 from public.nexora_friend_groups g
          where g.id = nexora_friend_group_members.group_id and g.owner_id = (select auth.uid()))
  and exists (select 1 from public.nexora_profiles p
              where p.id = (select auth.uid()) and p.onboarding_completed)
  and (profile_id = (select auth.uid()) or private.are_friends((select auth.uid()), profile_id))
);
create policy friend_group_members_delete_owner
on public.nexora_friend_group_members for delete to authenticated
using (
  exists (select 1 from public.nexora_friend_groups g
          where g.id = nexora_friend_group_members.group_id and g.owner_id = (select auth.uid()))
);

drop policy if exists friend_groups_write_owner on public.nexora_friend_groups;
create policy friend_groups_insert_owner
on public.nexora_friend_groups for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.nexora_profiles p
              where p.id = (select auth.uid()) and p.onboarding_completed)
);
create policy friend_groups_update_owner
on public.nexora_friend_groups for update to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.nexora_profiles p
              where p.id = (select auth.uid()) and p.onboarding_completed)
);
create policy friend_groups_delete_owner
on public.nexora_friend_groups for delete to authenticated
using (owner_id = (select auth.uid()));

drop policy if exists interests_write_own on public.nexora_profile_interests;
create policy interests_insert_own
on public.nexora_profile_interests for insert to authenticated
with check (profile_id = (select auth.uid()));
create policy interests_update_own
on public.nexora_profile_interests for update to authenticated
using (profile_id = (select auth.uid()))
with check (profile_id = (select auth.uid()));
create policy interests_delete_own
on public.nexora_profile_interests for delete to authenticated
using (profile_id = (select auth.uid()));
