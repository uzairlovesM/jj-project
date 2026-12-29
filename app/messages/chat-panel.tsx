'use client';

import Image from 'next/image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { trackAppwriteEvent } from '@/lib/appwrite/analytics';
import { ReportButton } from '@/components/report-button';
import { NexoraIcon } from '@/components/ui/nexora-icon';

type SenderProfile = { id: string; display_name: string | null; username: string };
type Attachment = {
  message_id: string;
  file_id: string;
  bucket_id: string;
  file_name: string;
  mime_type: string;
  byte_size: number;
};
type Reaction = { message_id: string; reaction: string; profile_id: string };

type ChatMessage = {
  id: string;
  body: string;
  message_type: string;
  sender_id: string;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  pinned_at: string | null;
  reply_to_id: string | null;
};

const PAGE_SIZE = 50;
const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '😮', '🔥'] as const;

export function ChatPanel({
  conversationId,
  userId,
  title,
  showOnlineStatus,
  showReadReceipts,
  onConversationChange,
}: {
  conversationId: string;
  userId: string;
  title: string;
  showOnlineStatus: boolean;
  showReadReceipts: boolean;
  onConversationChange: (id: string) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [profileMap, setProfileMap] = useState<Record<string, SenderProfile>>({});
  const [attachmentMap, setAttachmentMap] = useState<Record<string, Attachment[]>>({});
  const [reactionMap, setReactionMap] = useState<Record<string, Reaction[]>>({});
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [body, setBody] = useState('');
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [reply, setReply] = useState<ChatMessage | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [typing, setTyping] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [otherReadAt, setOtherReadAt] = useState<string | null>(null);
  const [otherSharesReadReceipts, setOtherSharesReadReceipts] = useState(false);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const typingTimerRef = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const supabaseRef = useRef<ReturnType<typeof createSupabaseBrowserClient> | null>(null);

  const getSupabase = useCallback(
    () => supabaseRef.current ?? (supabaseRef.current = createSupabaseBrowserClient()),
    [],
  );

  const hydrateExtras = useCallback(
    async (rows: ChatMessage[]) => {
      if (!rows.length) return;
      const supabase = getSupabase();
      const messageIds = rows.map((r) => r.id);
      const senderIds = [...new Set(rows.map((r) => r.sender_id).filter(Boolean))];

      const [profilesRes, attachmentsRes, reactionsRes] = await Promise.all([
        senderIds.length
          ? supabase.from('nexora_profiles').select('id,display_name,username').in('id', senderIds)
          : Promise.resolve({ data: [] as SenderProfile[], error: null }),
        supabase
          .from('nexora_message_attachments')
          .select('message_id,file_id,bucket_id,file_name,mime_type,byte_size')
          .in('message_id', messageIds),
        supabase
          .from('nexora_message_reactions')
          .select('message_id,reaction,profile_id')
          .in('message_id', messageIds),
      ]);

      if (!profilesRes.error && profilesRes.data?.length) {
        setProfileMap((prev) => {
          const next = { ...prev };
          for (const p of profilesRes.data as SenderProfile[]) next[p.id] = p;
          return next;
        });
      }

      if (!attachmentsRes.error && attachmentsRes.data) {
        setAttachmentMap((prev) => {
          const next = { ...prev };
          for (const id of messageIds) next[id] = [];
          for (const att of attachmentsRes.data as Attachment[]) {
            (next[att.message_id] ??= []).push(att);
          }
          return next;
        });
      }

      if (!reactionsRes.error && reactionsRes.data) {
        setReactionMap((prev) => {
          const next = { ...prev };
          for (const id of messageIds) next[id] = [];
          for (const react of reactionsRes.data as Reaction[]) {
            (next[react.message_id] ??= []).push(react);
          }
          return next;
        });
      }
    },
    [getSupabase],
  );

  // Use plain scalar select (no fragile nested PostgREST embeds) so PGRST200 can never break chat.
  const loadMessages = useCallback(
    async (query = '', before?: string) => {
      if (before) setLoadingMore(true);
      else setLoading(true);
      setError('');

      try {
        const supabase = getSupabase();
        let req = supabase
          .from('nexora_messages')
          .select('id,body,message_type,sender_id,created_at,edited_at,deleted_at,pinned_at,reply_to_id')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: false })
          .limit(PAGE_SIZE + 1);

        const cleaned = query.trim().replace(/[%_]/g, '');
        if (cleaned) req = req.ilike('body', `%${cleaned}%`);
        if (before) req = req.lt('created_at', before);

        const { data, error: loadError } = await req;
        if (loadError) {
          setError('Messages could not be loaded. Check your connection and try again.');
          return;
        }

        const fetched = (data ?? []) as ChatMessage[];
        setHasMore(fetched.length > PAGE_SIZE);
        const page = fetched.slice(0, PAGE_SIZE).reverse();

        if (before) {
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            return [...page.filter((m) => !seen.has(m.id)), ...prev].sort((a, b) =>
              a.created_at.localeCompare(b.created_at),
            );
          });
        } else {
          setMessages(page);
          if (!cleaned) {
            window.requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ block: 'end' }));
          }
        }

        await hydrateExtras(page);
      } catch {
        setError('Messages could not be loaded. Check your connection and try again.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [conversationId, getSupabase, hydrateExtras],
  );

  // Debounced search
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setActiveSearch(search.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    void loadMessages(activeSearch);
  }, [activeSearch, loadMessages]);

  useEffect(() => {
    let active = true;
    let channel: RealtimeChannel | undefined;

    async function setup() {
      const supabase = getSupabase();
      const { data: members } = await supabase
        .from('nexora_conversation_members')
        .select('profile_id,last_read_at')
        .eq('conversation_id', conversationId)
        .neq('profile_id', userId);

      if (!active) return;
      setOtherReadAt(members?.[0]?.last_read_at ?? null);
      if (members?.[0]?.profile_id) {
        const { data: otherProfile } = await supabase
          .from('nexora_profiles')
          .select('show_read_receipts')
          .eq('id', members[0].profile_id)
          .maybeSingle();
        if (active) setOtherSharesReadReceipts(otherProfile?.show_read_receipts === true);
      }

      if (showReadReceipts) {
        await supabase
          .from('nexora_conversation_members')
          .update({ last_read_at: new Date().toISOString() })
          .eq('conversation_id', conversationId)
          .eq('profile_id', userId);
      }

      const newChannel = supabase
        .channel(`chat-${conversationId}`,{config:{private:true,presence:{key:userId}}})
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'nexora_messages', filter: `conversation_id=eq.${conversationId}` },
          (payload: { new: Record<string, unknown>; old: Record<string, unknown>; eventType: string }) => {
            const row = (payload.new ?? payload.old) as unknown as ChatMessage | undefined;
            if (!row?.id) return;
            setMessages((current) => {
              if (payload.eventType === 'DELETE') return current.filter((item) => item.id !== row.id);
              if (current.some((item) => item.id === row.id)) {
                return current.map((item) => (item.id === row.id ? { ...item, ...row } : item));
              }
              return [...current, row].sort((a, b) => a.created_at.localeCompare(b.created_at));
            });
            if (payload.eventType === 'INSERT') {
              void hydrateExtras([row]);
              window.requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }));
            }
          },
        )
        .on('broadcast', { event: 'typing' }, (payload: { payload?: { userId?: string } }) => {
          if (payload.payload?.userId !== userId) {
            setTyping(true);
            if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
            typingTimerRef.current = window.setTimeout(() => setTyping(false), 1800);
          }
        })
        .on('presence', { event: 'sync' }, () => {
          setOnlineCount(Math.max(0, Object.keys(newChannel.presenceState()).length - (showOnlineStatus ? 1 : 0)));
        });

      channel = newChannel;
      channelRef.current = newChannel;
      newChannel.subscribe(async (status: string) => {
        if (status === 'SUBSCRIBED' && showOnlineStatus) {
          await newChannel.track({ userId, online: true, at: new Date().toISOString() });
        }
      });
    }

    void setup();
    return () => {
      active = false;
      if (channel) void getSupabase().removeChannel(channel);
      channelRef.current = null;
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    };
  }, [conversationId, getSupabase, hydrateExtras, showOnlineStatus, showReadReceipts, userId]);

  const replyLookup = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  async function send() {
    if (!body.trim() || busy) return;
    const text = body.trim();
    if (Array.from(text).length > 10000) {
      setError('Messages must be 10,000 characters or fewer.');
      return;
    }
    setBusy(true);
    setError('');
    setBody('');
    try {
      const { error: sendError } = await getSupabase().from('nexora_messages').insert({
        conversation_id: conversationId,
        sender_id: userId,
        body: text,
        message_type: 'text',
        reply_to_id: reply?.id ?? null,
      });
      if (sendError) {
        setError('Message could not be sent. Your text has been kept so you can retry.');
        setBody(text);
      } else {
        trackAppwriteEvent('message_sent', { message_type: 'text' });
        setReply(null);
      }
    } catch {
      setError('Message could not be sent. Your text has been kept so you can retry.');
      setBody(text);
    } finally {
      setBusy(false);
    }
  }

  async function uploadFile(file: File) {
    if (!file.size) {
      setError('Choose a file that is not empty.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('Files must be 20 MB or smaller.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.set('file', file);
      form.set('conversationId', conversationId);
      const upload = await fetch('/api/appwrite/upload', { method: 'POST', body: form });
      const fileData = await upload.json();
      if (!upload.ok) throw new Error(fileData.error || 'Upload failed.');

      const type = file.type.startsWith('image/')
        ? 'image'
        : file.type.startsWith('video/')
          ? 'video'
          : file.type.startsWith('audio/')
            ? 'voice'
            : 'file';

      const supabase = getSupabase();
      const { data: message, error: messageError } = await supabase
        .from('nexora_messages')
        .insert({
          conversation_id: conversationId,
          sender_id: userId,
          body: '',
          message_type: type,
          reply_to_id: reply?.id ?? null,
        })
        .select('id')
        .single();
      if (messageError || !message) throw new Error('The message attachment could not be prepared. Try again.');

      const { error: attachError } = await supabase.from('nexora_message_attachments').insert({
        message_id: message.id,
        provider: 'appwrite',
        bucket_id: fileData.bucketId,
        file_id: fileData.fileId,
        file_name: fileData.fileName,
        mime_type: fileData.mimeType,
        byte_size: fileData.byteSize,
      });
      if (attachError) throw new Error('The attachment could not be linked to your message. Try again.');

      trackAppwriteEvent('message_attachment_sent', { attachment_type: type });
      setReply(null);
      await loadMessages(activeSearch);
    } catch (e) {
      setError(
        e instanceof Error && !/violates|constraint|postgres|supabase/i.test(e.message)
          ? e.message
          : 'File upload could not be completed. Check your connection and try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleVoiceRecording() {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia || !('MediaRecorder' in window)) {
        setError('Voice notes are not supported by this browser.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const file = new File([blob], `voice-note-${Date.now()}.webm`, { type: blob.type || 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;
        if (file.size) void uploadFile(file);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      setError(
        name === 'NotAllowedError'
          ? 'Allow microphone access in your browser to record a voice note.'
          : 'A voice note could not be started. Check microphone access and try again.',
      );
    }
  }

  async function reactTo(message: ChatMessage, reaction: string) {
    const existingList = reactionMap[message.id] ?? [];
    const already = existingList.some((r) => r.profile_id === userId && r.reaction === reaction);

    setReactionMap((prev) => {
      const cur = prev[message.id] ?? [];
      return {
        ...prev,
        [message.id]: already
          ? cur.filter((r) => !(r.profile_id === userId && r.reaction === reaction))
          : [...cur, { message_id: message.id, profile_id: userId, reaction }],
      };
    });

    try {
      const supabase = getSupabase();
      const result = already
        ? await supabase
            .from('nexora_message_reactions')
            .delete()
            .eq('message_id', message.id)
            .eq('profile_id', userId)
            .eq('reaction', reaction)
        : await supabase
            .from('nexora_message_reactions')
            .insert({ message_id: message.id, profile_id: userId, reaction });
      if (result.error) throw result.error;
    } catch {
      setError('Reaction could not be saved. Try again.');
      void hydrateExtras([message]);
    }
  }

  async function saveEdit(message: ChatMessage) {
    const next = editingText.trim();
    if (!next) return;
    const { error: e } = await getSupabase()
      .from('nexora_messages')
      .update({ body: next, edited_at: new Date().toISOString() })
      .eq('id', message.id)
      .eq('sender_id', userId);
    if (e) {
      setError('Message could not be updated. Refresh and try again.');
      return;
    }
    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, body: next, edited_at: new Date().toISOString() } : m)),
    );
    setEditingId(null);
    setEditingText('');
  }

  async function confirmRemove(message: ChatMessage) {
    const { error: e } = await getSupabase()
      .from('nexora_messages')
      .update({ body: 'Message deleted', deleted_at: new Date().toISOString() })
      .eq('id', message.id)
      .eq('sender_id', userId);
    if (e) {
      setError('Message could not be deleted. Refresh and try again.');
      return;
    }
    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, body: 'Message deleted', deleted_at: new Date().toISOString() } : m)),
    );
    setConfirmDeleteId(null);
  }

  async function pin(message: ChatMessage) {
    const { error: e } = await getSupabase().rpc('set_message_pinned', {
      p_message_id: message.id,
      p_pinned: !message.pinned_at,
    });
    if (e) setError('Message could not be pinned. Refresh and try again.');
    else {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === message.id ? { ...m, pinned_at: message.pinned_at ? null : new Date().toISOString() } : m,
        ),
      );
    }
  }

  async function memberSetting(field: 'muted_until' | 'archived_at', value: string | null) {
    const { error: e } = await getSupabase()
      .from('nexora_conversation_members')
      .update({ [field]: value })
      .eq('conversation_id', conversationId)
      .eq('profile_id', userId);
    if (e) setError('Conversation setting could not be changed. Refresh and try again.');
    else if (field === 'archived_at' && value) onConversationChange('');
  }

  return (
    <section
      className="panel chat-panel-shell"
      style={{ display: 'flex', flexDirection: 'column', minHeight: 540, maxHeight: 760, overflow: 'hidden' }}
    >
      <header
        style={{
          padding: '14px 18px',
          borderBottom: '1px solid var(--color-border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {title}
          </strong>
          <div className="subtle" style={{ fontSize: 11 }}>
            {typing ? 'typing…' : onlineCount > 0 ? `${onlineCount} online` : 'Conversation'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className="icon-button"
            aria-label="Mute conversation for 24 hours"
            title="Mute for 24 hours"
            onClick={() => void memberSetting('muted_until', new Date(Date.now() + 86_400_000).toISOString())}
          >
            <NexoraIcon name="bell" size={16} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Archive conversation"
            title="Archive conversation"
            onClick={() => void memberSetting('archived_at', new Date().toISOString())}
          >
            <NexoraIcon name="layers" size={16} />
          </button>
        </div>
      </header>

      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--color-border)', display: 'flex', gap: 8, alignItems: 'center' }}>
        <label htmlFor="conversation-search" className="sr-only">Search messages</label>
        <input
          id="conversation-search"
          className="input"
          style={{ flex: 1, minWidth: 0 }}
          aria-label="Search messages"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search this conversation…"
        />
        {search && (
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }}
            onClick={() => setSearch('')}
          >
            Clear
          </button>
        )}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'grid', alignContent: 'start', gap: 12 }}>
        {hasMore && !loading && (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ justifySelf: 'center', minHeight: 32, padding: '0 14px', fontSize: 12 }}
            disabled={loadingMore}
            onClick={() => {
              const oldest = messages[0]?.created_at;
              if (oldest) void loadMessages(activeSearch, oldest);
            }}
          >
            {loadingMore ? 'Loading…' : 'Load earlier messages'}
          </button>
        )}

        {loading ? (
          <p className="muted" role="status" style={{ textAlign: 'center', padding: '24px 0' }}>
            Loading messages…
          </p>
        ) : messages.length === 0 ? (
          <div className="empty-state">
            <h3>{activeSearch ? 'No matching messages.' : 'No messages yet.'}</h3>
            <p>{activeSearch ? 'Try another keyword or clear your search.' : 'Start the conversation with a thoughtful hello.'}</p>
          </div>
        ) : (
          messages.map((message) => {
            const mine = message.sender_id === userId;
            const sender = profileMap[message.sender_id];
            const replied = message.reply_to_id ? replyLookup.get(message.reply_to_id) : undefined;
            const attachment = attachmentMap[message.id]?.[0];
            const mediaUrl = attachment ? `/api/media/${attachment.file_id}?message=${message.id}` : null;
            const reactions = reactionMap[message.id] ?? [];

            return (
              <article
                key={message.id}
                style={{
                  justifySelf: mine ? 'end' : 'start',
                  maxWidth: 'min(88%, 520px)',
                  padding: '10px 13px',
                  borderRadius: 14,
                  background: mine ? 'rgba(255,215,0,.1)' : 'rgba(255,255,255,.055)',
                  border: `1px solid ${message.pinned_at ? 'rgba(255,215,0,.45)' : 'var(--color-border)'}`,
                }}
              >
                {!mine && (
                  <div className="subtle" style={{ fontSize: 11, marginBottom: 4 }}>
                    {sender?.display_name ?? 'Member'}
                  </div>
                )}

                {message.reply_to_id && (
                  <div
                    className="subtle"
                    style={{ fontSize: 10, borderLeft: '2px solid var(--gold-400)', paddingLeft: 8, marginBottom: 7 }}
                  >
                    Reply: {replied?.body?.slice(0, 80) ?? 'Earlier message'}
                  </div>
                )}

                {editingId === message.id ? (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <input
                      className="input"
                      style={{ flex: 1, minWidth: 160 }}
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void saveEdit(message);
                        if (e.key === 'Escape') {
                          setEditingId(null);
                          setEditingText('');
                        }
                      }}
                    />
                    <button type="button" className="btn btn-primary" style={{ minHeight: 32, padding: '0 10px', fontSize: 12 }} onClick={() => void saveEdit(message)}>
                      Save
                    </button>
                    <button type="button" className="btn btn-ghost" style={{ minHeight: 32, padding: '0 8px', fontSize: 12 }} onClick={() => { setEditingId(null); setEditingText(''); }}>
                      Cancel
                    </button>
                  </div>
                ) : message.deleted_at ? (
                  <p className="subtle" style={{ fontStyle: 'italic', margin: 0 }}>Message deleted</p>
                ) : message.message_type === 'image' && mediaUrl ? (
                  <a href={mediaUrl} target="_blank" rel="noopener noreferrer">
                    <Image
                      src={mediaUrl}
                      alt={attachment?.file_name ?? 'Shared image'}
                      width={520}
                      height={260}
                      unoptimized
                      style={{ width: '100%', height: 'auto', maxHeight: 260, objectFit: 'contain', borderRadius: 8 }}
                    />
                  </a>
                ) : message.message_type === 'video' && mediaUrl ? (
                  <video src={mediaUrl} controls style={{ maxWidth: '100%', maxHeight: 260, borderRadius: 8 }} />
                ) : message.message_type === 'voice' && mediaUrl ? (
                  <audio src={mediaUrl} controls style={{ maxWidth: '100%' }} />
                ) : message.message_type === 'file' && mediaUrl ? (
                  <a href={mediaUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                    {attachment?.file_name ?? 'Download file'}
                  </a>
                ) : (
                  <p style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message.body}</p>
                )}

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7, alignItems: 'center' }}>
                  <span className="subtle" style={{ fontSize: 9 }}>
                    {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {message.edited_at && !message.deleted_at && (
                    <span className="subtle" style={{ fontSize: 9 }}>edited</span>
                  )}
                  {message.pinned_at && <span className="tag">Pinned</span>}
                  {reactions.map((item, idx) => (
                    <span key={`${item.reaction}-${item.profile_id}-${idx}`} className="tag">{item.reaction}</span>
                  ))}
                  <button type="button" className="btn btn-ghost" style={{ minHeight: 22, padding: '0 4px', fontSize: 10 }} onClick={() => setReply(message)}>
                    Reply
                  </button>
                  {QUICK_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      className="btn btn-ghost"
                      style={{ minHeight: 22, padding: '0 3px', fontSize: 10 }}
                      aria-label={`React ${emoji}`}
                      onClick={() => void reactTo(message, emoji)}
                    >
                      {emoji}
                    </button>
                  ))}
                  <button type="button" className="btn btn-ghost" style={{ minHeight: 22, padding: '0 4px', fontSize: 10 }} onClick={() => void pin(message)}>
                    {message.pinned_at ? 'Unpin' : 'Pin'}
                  </button>
                  {!mine && <ReportButton type="message" id={message.id} label="Report" />}
                  {mine && !message.deleted_at && (
                    <>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ minHeight: 22, padding: '0 4px', fontSize: 10 }}
                        onClick={() => {
                          setEditingId(message.id);
                          setEditingText(message.body);
                        }}
                      >
                        Edit
                      </button>
                      {confirmDeleteId === message.id ? (
                        <>
                          <button type="button" className="btn btn-ghost" style={{ minHeight: 22, padding: '0 4px', fontSize: 10, color: '#f87171' }} onClick={() => void confirmRemove(message)}>
                            Confirm
                          </button>
                          <button type="button" className="btn btn-ghost" style={{ minHeight: 22, padding: '0 4px', fontSize: 10 }} onClick={() => setConfirmDeleteId(null)}>
                            Keep
                          </button>
                        </>
                      ) : (
                        <button type="button" className="btn btn-ghost" style={{ minHeight: 22, padding: '0 4px', fontSize: 10 }} onClick={() => setConfirmDeleteId(message.id)}>
                          Delete
                        </button>
                      )}
                    </>
                  )}
                </div>
              </article>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {reply && (
        <div style={{ padding: '8px 14px', borderTop: '1px solid var(--color-border)', fontSize: 12, color: 'var(--ink-300)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Replying to: {reply.body.slice(0, 80)}
          </span>
          <button type="button" className="btn btn-ghost" style={{ minHeight: 28, padding: '0 8px', fontSize: 11 }} onClick={() => setReply(null)}>
            Cancel
          </button>
        </div>
      )}

      {error && (
        <div className="error-notice" role="alert" style={{ margin: '0 14px 8px' }}>
          <span className="error-notice-icon" aria-hidden="true">!</span>
          <p>{error}</p>
          <button type="button" className="error-retry" onClick={() => void loadMessages(activeSearch)}>
            Retry
          </button>
        </div>
      )}

      <form
        className="chat-composer-form"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        style={{
          display: 'flex',
          flexWrap: 'nowrap',
          gap: 6,
          padding: 10,
          borderTop: '1px solid var(--color-border)',
          alignItems: 'center',
        }}
      >
        <label htmlFor="message-composer" className="sr-only">Message</label>
        <button
          type="button"
          className="icon-button"
          style={{ flexShrink: 0 }}
          title="Attach image, video, voice note or file"
          aria-label="Attach image, video, voice note or file"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
        >
          +
        </button>
        <button
          type="button"
          className="icon-button"
          style={{ flexShrink: 0, color: recording ? '#f87171' : undefined }}
          title={recording ? 'Stop voice note' : 'Record voice note'}
          aria-label={recording ? 'Stop voice note' : 'Record voice note'}
          onClick={() => void toggleVoiceRecording()}
          disabled={busy}
        >
          {recording ? '■' : '●'}
        </button>
        <input
          ref={fileRef}
          type="file"
          hidden
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/webm,audio/ogg,audio/mpeg,application/pdf"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadFile(file);
            e.currentTarget.value = '';
          }}
        />
        <input
          id="message-composer"
          className="input"
          style={{ flex: 1, minWidth: 0 }}
          maxLength={10000}
          aria-label="Message"
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            void channelRef.current?.send({ type: 'broadcast', event: 'typing', payload: { userId } });
          }}
          placeholder={recording ? 'Recording…' : 'Write a message…'}
        />
        <button
          className="btn btn-primary"
          style={{ flexShrink: 0, padding: '0 14px', minHeight: 40 }}
          type="submit"
          disabled={busy || !body.trim()}
          aria-busy={busy}
        >
          Send
        </button>
      </form>

      {otherSharesReadReceipts && otherReadAt && (
        <div className="subtle" style={{ fontSize: 10, textAlign: 'right', padding: '0 14px 8px' }}>
          Last read {new Date(otherReadAt).toLocaleTimeString()}
        </div>
      )}
    </section>
  );
}
