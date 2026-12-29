-- Partial performance indexes for Nexora messaging inbox, pending requests, and pinned messages
create index if not exists nexora_conversation_members_active_inbox_idx
  on public.nexora_conversation_members (profile_id, joined_at desc)
  where archived_at is null;

create index if not exists nexora_message_requests_pending_recipient_idx
  on public.nexora_message_requests (recipient_id, created_at desc)
  where status = 'pending';

create index if not exists nexora_messages_pinned_idx
  on public.nexora_messages (conversation_id, pinned_at desc)
  where pinned_at is not null and deleted_at is null;

notify pgrst, 'reload schema';
