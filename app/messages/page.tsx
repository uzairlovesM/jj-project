import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { resolveNexoraActor } from '@/lib/dal/firebase-profile';
import { MessagesClient } from './messages-client';

type MembershipRow = {
  conversation_id: string;
  role: string;
  last_read_at: string | null;
  muted_until: string | null;
  joined_at: string;
};

type ConversationMeta = {
  id: string;
  title: string | null;
  conversation_type: 'direct' | 'group';
  updated_at: string;
};

type LatestMessageRow = {
  conversation_id: string;
  body: string;
  message_type: string;
  sender_id: string;
  created_at: string;
  deleted_at: string | null;
};

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ conversation?: string }>;
}) {
  const { conversation } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const actor = await resolveNexoraActor(supabase);

  if (actor.status === 'firebase_unlinked') {
    return (
      <main className="page-main msg-page-main nx-enter">
        <span className="eyebrow">YOUR PRIVATE SPACE</span>
        <h1 className="page-title display">Link your Nexora profile.</h1>
        <p className="muted" style={{ marginBottom: 20 }}>Your Firebase Auth session is active, but it is not linked to a Nexora profile yet.</p>
        <Link href="/settings" className="btn btn-primary">Open Settings</Link>
      </main>
    );
  }
  if (actor.status !== 'authenticated') {
    if (!user) redirect('/login');
    redirect('/login');
  }
  const userId = actor.userId;
  const db = actor.db;

  if (actor.onboardingCompleted === false) redirect('/onboarding');
  if (actor.onboardingCompleted === null) {
    const { data: onboarding, error: onboardingError } = await db
      .from('nexora_profiles')
      .select('onboarding_completed')
      .eq('id', userId)
      .maybeSingle();
    if (onboardingError) throw new Error('Messages could not be loaded.');
    if (!onboarding?.onboarding_completed) redirect('/onboarding');
  }

  // Plain scalar queries only — avoids fragile nested PostgREST embeds (PGRST200).
  const [membershipsResult, profileResult, requestsResult] = await Promise.all([
    db
      .from('nexora_conversation_members')
      .select('conversation_id,role,last_read_at,muted_until,joined_at')
      .eq('profile_id', userId)
      .is('archived_at', null)
      .order('joined_at', { ascending: false }),
    db
      .from('nexora_profiles')
      .select('show_online_status,show_read_receipts')
      .eq('id', userId)
      .maybeSingle(),
    db
      .from('nexora_message_requests')
      .select('id,sender_id,initial_message,created_at')
      .eq('recipient_id', userId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
  ]);

  if (membershipsResult.error || profileResult.error || requestsResult.error) {
    throw new Error('Messages could not be loaded.');
  }

  const memberships = (membershipsResult.data ?? []) as MembershipRow[];
  const requests = requestsResult.data ?? [];
  const conversationIds = memberships.map((row) => row.conversation_id);

  let conversationRows: ConversationMeta[] = [];
  let otherMembers: { conversation_id: string; profile_id: string }[] = [];
  let latestMessages: LatestMessageRow[] = [];

  if (conversationIds.length) {
    const [convRes, othersRes, latestRes] = await Promise.all([
      db
        .from('nexora_conversations')
        .select('id,title,conversation_type,updated_at')
        .in('id', conversationIds),
      db
        .from('nexora_conversation_members')
        .select('conversation_id,profile_id')
        .in('conversation_id', conversationIds)
        .neq('profile_id', userId),
      db
        .from('nexora_messages')
        .select('conversation_id,body,message_type,sender_id,created_at,deleted_at')
        .in('conversation_id', conversationIds)
        .order('created_at', { ascending: false })
        .limit(Math.min(300, Math.max(50, conversationIds.length * 6))),
    ]);

    if (convRes.error) throw new Error('Conversations could not be loaded.');
    if (othersRes.error) throw new Error('Conversation members could not be loaded.');
    conversationRows = (convRes.data ?? []) as ConversationMeta[];
    otherMembers = othersRes.data ?? [];
    if (!latestRes.error && latestRes.data) {
      latestMessages = latestRes.data as LatestMessageRow[];
    }
  }

  const latestByConversation = new Map<string, LatestMessageRow>();
  for (const msg of latestMessages) {
    if (!latestByConversation.has(msg.conversation_id)) {
      latestByConversation.set(msg.conversation_id, msg);
    }
  }

  const otherProfileIds = [...new Set(otherMembers.map((row) => row.profile_id))];
  const senderIds = [...new Set(requests.map((row) => row.sender_id))];
  const allProfileIds = [...new Set([...otherProfileIds, ...senderIds])];

  let profileRows: { id: string; display_name: string | null; username: string }[] = [];
  if (allProfileIds.length) {
    const result = await db
      .from('nexora_profiles')
      .select('id,display_name,username')
      .in('id', allProfileIds);
    if (result.error) throw new Error('Conversation profiles could not be loaded.');
    profileRows = result.data ?? [];
  }

  const profileById = new Map(profileRows.map((p) => [p.id, p]));
  const convById = new Map(conversationRows.map((c) => [c.id, c]));

  const conversations = memberships
    .map((membership) => {
      const item = convById.get(membership.conversation_id);
      if (!item) return null;
      const other = otherMembers.find((member) => member.conversation_id === membership.conversation_id);
      const otherProfile = other ? profileById.get(other.profile_id) : undefined;
      const lastMsg = latestByConversation.get(membership.conversation_id);

      let lastPreview = '';
      if (lastMsg) {
        if (lastMsg.deleted_at) {
          lastPreview = 'Message deleted';
        } else if (lastMsg.message_type === 'image') {
          lastPreview = '📷 Photo';
        } else if (lastMsg.message_type === 'video') {
          lastPreview = '🎥 Video';
        } else if (lastMsg.message_type === 'voice') {
          lastPreview = '🎤 Voice note';
        } else if (lastMsg.message_type === 'file') {
          lastPreview = '📎 File attachment';
        } else {
          lastPreview = lastMsg.body.slice(0, 80);
        }
      }

      const lastActivityAt = lastMsg?.created_at ?? item.updated_at;
      const hasUnread = Boolean(
        lastMsg &&
          lastMsg.sender_id !== userId &&
          (!membership.last_read_at || new Date(lastMsg.created_at) > new Date(membership.last_read_at)),
      );

      return {
        id: item.id,
        title: item.title ?? '',
        conversation_type: item.conversation_type,
        updated_at: lastActivityAt,
        otherName:
          item.conversation_type === 'group'
            ? item.title ?? 'Group conversation'
            : otherProfile?.display_name ?? 'Direct message',
        otherUsername: item.conversation_type === 'group' ? undefined : otherProfile?.username,
        lastMessagePreview: lastPreview,
        lastMessageMine: lastMsg ? lastMsg.sender_id === userId : false,
        unread: hasUnread,
        mutedUntil: membership.muted_until,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

  const requestRows = requests.map((row) => ({
    ...row,
    senderName: profileById.get(row.sender_id)?.display_name ?? 'Nexora member',
  }));

  return (
    <main className="page-main msg-page-main nx-enter">
      <span className="eyebrow">YOUR PRIVATE SPACE</span>
      <h1 className="page-title display">Messages.</h1>
      <p className="muted" style={{ marginBottom: 25 }}>
        Private conversations, groups, voice notes and shared moments.
      </p>
      <MessagesClient
        initialConversations={conversations}
        userId={userId}
        requests={requestRows}
        showOnlineStatus={profileResult.data?.show_online_status ?? true}
        showReadReceipts={profileResult.data?.show_read_receipts ?? true}
        initialConversation={conversation}
      />
    </main>
  );
}
