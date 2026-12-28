-- Applied to live MSginger (ogbmuobajeyjluxklifv) on 2026-12-29
-- 1. CRITICAL FIX: nexora_messages RLS tautology (m.conversation_id = m.conversation_id -> true)
DROP POLICY IF EXISTS messages_read_member ON public.nexora_messages;
CREATE POLICY messages_read_member ON public.nexora_messages
  FOR SELECT TO authenticated
  USING (private.is_conversation_member(conversation_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS messages_insert_member ON public.nexora_messages;
CREATE POLICY messages_insert_member ON public.nexora_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND private.is_conversation_member(conversation_id, (SELECT auth.uid()))
  );

-- 2. CRITICAL FIX: Prevent arbitrary users from joining any private conversation by UUID
DROP POLICY IF EXISTS conversation_members_insert_self_or_creator ON public.nexora_conversation_members;
CREATE POLICY conversation_members_insert_self_or_creator ON public.nexora_conversation_members
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.nexora_conversations c
      WHERE c.id = nexora_conversation_members.conversation_id
        AND c.created_by = (SELECT auth.uid())
    )
    OR private.is_conversation_admin(conversation_id, (SELECT auth.uid()))
  );

-- 3. FIX: Missing DELETE policy on nexora_notifications
DROP POLICY IF EXISTS notifications_delete_recipient ON public.nexora_notifications;
CREATE POLICY notifications_delete_recipient ON public.nexora_notifications
  FOR DELETE TO authenticated
  USING (recipient_id = (SELECT auth.uid()));

-- 4. FIX: Only recipient can update invite status (prevent sender self-accept bypass)
DROP POLICY IF EXISTS game_invites_update_recipient ON public.nexora_game_invites;
CREATE POLICY game_invites_update_recipient ON public.nexora_game_invites
  FOR UPDATE TO authenticated
  USING (recipient_id = (SELECT auth.uid()))
  WITH CHECK (recipient_id = (SELECT auth.uid()));

-- 5. FIX: Tighten nexora_game_rooms update WITH CHECK (prevent room hijack)
DROP POLICY IF EXISTS game_rooms_update_member ON public.nexora_game_rooms;
CREATE POLICY game_rooms_update_member ON public.nexora_game_rooms
  FOR UPDATE TO authenticated
  USING (
    host_id = (SELECT auth.uid())
    OR guest_id = (SELECT auth.uid())
    OR (status = 'waiting' AND guest_id IS NULL)
  )
  WITH CHECK (
    host_id = (SELECT auth.uid())
    OR guest_id = (SELECT auth.uid())
  );

-- 6. CRITICAL FIX: Drop wide-open {public} qual=true policies on 12 legacy 0-row tables
DROP POLICY IF EXISTS bookmarks_delete_anon ON public.bookmarks;
DROP POLICY IF EXISTS bookmarks_insert_anon ON public.bookmarks;
DROP POLICY IF EXISTS bookmarks_select_anon ON public.bookmarks;
DROP POLICY IF EXISTS e2ee_insert_anon ON public.e2ee_keys;
DROP POLICY IF EXISTS e2ee_select_all ON public.e2ee_keys;
DROP POLICY IF EXISTS jr_insert_anon ON public.join_requests;
DROP POLICY IF EXISTS jr_select_all ON public.join_requests;
DROP POLICY IF EXISTS jr_update_anon ON public.join_requests;
DROP POLICY IF EXISTS reactions_delete_anon ON public.message_reactions;
DROP POLICY IF EXISTS reactions_insert_anon ON public.message_reactions;
DROP POLICY IF EXISTS reactions_select_anon ON public.message_reactions;
DROP POLICY IF EXISTS messages_insert_anon ON public.messages;
DROP POLICY IF EXISTS messages_select_all ON public.messages;
DROP POLICY IF EXISTS messages_update_anon ON public.messages;
DROP POLICY IF EXISTS reports_insert_anon ON public.reports;
DROP POLICY IF EXISTS members_select_all ON public.room_members;
DROP POLICY IF EXISTS roles_insert_anon ON public.room_roles;
DROP POLICY IF EXISTS roles_select_all ON public.room_roles;
DROP POLICY IF EXISTS rooms_insert_anon ON public.rooms;
DROP POLICY IF EXISTS rooms_select_all ON public.rooms;
DROP POLICY IF EXISTS rooms_update_anon ON public.rooms;
DROP POLICY IF EXISTS users_insert_anon ON public.users;
DROP POLICY IF EXISTS users_select_all ON public.users;
DROP POLICY IF EXISTS users_update_anon ON public.users;

-- 7. PERFORMANCE: Add covering indexes for active nexora_* unindexed foreign keys
CREATE INDEX IF NOT EXISTS nexora_game_invites_sender_id_idx
  ON public.nexora_game_invites (sender_id);
CREATE INDEX IF NOT EXISTS nexora_game_rooms_turn_profile_id_idx
  ON public.nexora_game_rooms (turn_profile_id);
CREATE INDEX IF NOT EXISTS nexora_game_rooms_winner_id_idx
  ON public.nexora_game_rooms (winner_id);

-- 8. WEB PUSH: Add optional vapid_key_id for safe future VAPID key rotation
ALTER TABLE public.nexora_push_subscriptions
  ADD COLUMN IF NOT EXISTS vapid_key_id text;
