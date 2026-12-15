-- Authorize chat Broadcast and Presence only for users who belong to that conversation.
-- The application uses private channel topics in the form chat-<conversation UUID>.
create policy nexora_chat_members_can_receive
on realtime.messages
for select to authenticated
using (
  realtime.messages.extension in ('broadcast','presence')
  and exists (
    select 1
    from public.nexora_conversation_members m
    where m.profile_id = (select auth.uid())
      and m.conversation_id::text = substring((select realtime.topic()) from 6)
  )
);

create policy nexora_chat_members_can_send
on realtime.messages
for insert to authenticated
with check (
  realtime.messages.extension in ('broadcast','presence')
  and exists (
    select 1
    from public.nexora_conversation_members m
    where m.profile_id = (select auth.uid())
      and m.conversation_id::text = substring((select realtime.topic()) from 6)
  )
);
