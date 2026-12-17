import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { MessagesClient } from './messages-client';

type ConversationRow = { conversation_id: string; conversations: { id: string; title: string | null; conversation_type: 'direct' | 'group'; updated_at: string } | null };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ conversation?: string }> }) {
  const { conversation } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: onboarding, error: onboardingError } = await supabase.from('nexora_profiles').select('onboarding_completed').eq('id', user.id).maybeSingle();
  if (onboardingError) throw new Error('Messages could not be loaded.');
  if (!onboarding?.onboarding_completed) redirect('/onboarding');

  const [membershipsResult, profileResult, requestsResult] = await Promise.all([
    supabase.from('nexora_conversation_members').select('conversation_id,role,conversations:nexora_conversations(id,title,conversation_type,updated_at)').eq('profile_id', user.id).is('archived_at', null).order('joined_at', { ascending: false }),
    supabase.from('nexora_profiles').select('show_online_status,show_read_receipts').eq('id', user.id).maybeSingle(),
    supabase.from('nexora_message_requests').select('id,sender_id,initial_message,created_at').eq('recipient_id', user.id).eq('status', 'pending').order('created_at', { ascending: false }),
  ]);
  if (membershipsResult.error || profileResult.error || requestsResult.error) throw new Error('Messages could not be loaded.');
  const memberships = (membershipsResult.data ?? []) as unknown as ConversationRow[];
  const requests = requestsResult.data ?? [];
  const conversationIds = memberships.map(row => row.conversation_id);
  let otherMembers: { conversation_id: string; profile_id: string }[] = [];
  if (conversationIds.length) {
    const result = await supabase.from('nexora_conversation_members').select('conversation_id,profile_id').in('conversation_id', conversationIds).neq('profile_id', user.id);
    if (result.error) throw new Error('Conversation members could not be loaded.');
    otherMembers = result.data ?? [];
  }
  const otherProfileIds = [...new Set(otherMembers.map(row => row.profile_id))];
  let otherProfiles: { id: string; display_name: string | null; username: string }[] = [];
  if (otherProfileIds.length) {
    const result = await supabase.from('nexora_profiles').select('id,display_name,username').in('id', otherProfileIds);
    if (result.error) throw new Error('Conversation profiles could not be loaded.');
    otherProfiles = result.data ?? [];
  }
  const conversations = memberships.map(row => {
    const item = row.conversations;
    const other = otherMembers.find(member => member.conversation_id === row.conversation_id);
    const otherProfile = otherProfiles.find(profile => profile.id === other?.profile_id);
    return item ? { id: item.id, title: item.title ?? '', conversation_type: item.conversation_type, updated_at: item.updated_at, otherName: item.conversation_type === 'group' ? item.title ?? 'Group conversation' : otherProfile?.display_name ?? 'Direct message' } : null;
  }).filter((item): item is NonNullable<typeof item> => item !== null);

  const senderIds = [...new Set(requests.map(row => row.sender_id))];
  let senders: { id: string; display_name: string | null }[] = [];
  if (senderIds.length) {
    const result = await supabase.from('nexora_profiles').select('id,display_name').in('id', senderIds);
    if (result.error) throw new Error('Message request senders could not be loaded.');
    senders = result.data ?? [];
  }
  const requestRows = requests.map(row => ({ ...row, senderName: senders.find(item => item.id === row.sender_id)?.display_name ?? 'Nexora member' }));
  return <main className="page-main"><span className="eyebrow">YOUR PRIVATE SPACE</span><h1 className="page-title display">Messages.</h1><p className="muted" style={{ marginBottom: 25 }}>Private conversations, groups and shared moments.</p><MessagesClient initialConversations={conversations} userId={user.id} requests={requestRows} showOnlineStatus={profileResult.data?.show_online_status ?? true} showReadReceipts={profileResult.data?.show_read_receipts ?? true} initialConversation={conversation}/></main>;
}
