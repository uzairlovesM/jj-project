'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ClipboardEvent, DragEvent, KeyboardEvent, ReactNode } from 'react';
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
  _status?: 'sending' | 'sent' | 'failed';
  _tempId?: string;
};

const PAGE_SIZE = 50;
const GROUP_WINDOW_MS = 5 * 60 * 1000;
const MAX_MESSAGE_CHARS = 10_000;
const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '😮', '🔥'] as const;
const PICKER_EMOJIS = [
  '😀', '😂', '🥹', '😍', '🤩', '😎',
  '🤔', '😮', '😢', '😡', '🥳', '🙏',
  '👍', '👎', '👏', '🔥', '💯', '⭐',
  '🎉', '❤️', '💜', '🎮', '🏆', '✨',
] as const;

function initialsOf(label: string) {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function dayKey(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDayLabel(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const yestKey = `${yest.getFullYear()}-${yest.getMonth()}-${yest.getDate()}`;
  const key = dayKey(iso);
  if (key === todayKey) return 'Today';
  if (key === yestKey) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function previewTextFor(msg: { body: string; message_type: string; deleted_at: string | null }) {
  if (msg.deleted_at) return 'Message deleted';
  if (msg.message_type === 'image') return '📷 Photo';
  if (msg.message_type === 'video') return '🎥 Video';
  if (msg.message_type === 'voice') return '🎤 Voice note';
  if (msg.message_type === 'file') return '📎 File attachment';
  return msg.body.slice(0, 80);
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderRichBody(text: string, query: string): ReactNode {
  const urlRegex = /(https?:\/\/[^\s<]+)/g;
  const parts = text.split(urlRegex);
  const cleaned = query.trim();
  const highlightRegex = cleaned ? new RegExp(`(${escapeRegExp(cleaned)})`, 'gi') : null;

  return parts.map((part, idx) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={`u-${idx}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: '#ffd700', textDecoration: 'underline', overflowWrap: 'anywhere' }}
        >
          {part}
        </a>
      );
    }
    if (!highlightRegex) return <Fragment key={`t-${idx}`}>{part}</Fragment>;
    const subParts = part.split(highlightRegex);
    return (
      <Fragment key={`t-${idx}`}>
        {subParts.map((sub, subIdx) =>
          sub.toLowerCase() === cleaned.toLowerCase() ? (
            <mark
              key={`m-${subIdx}`}
              style={{
                background: 'rgba(255,215,0,.35)',
                color: '#fff',
                borderRadius: 3,
                padding: '0 2px',
              }}
            >
              {sub}
            </mark>
          ) : (
            <Fragment key={`s-${subIdx}`}>{sub}</Fragment>
          ),
        )}
      </Fragment>
    );
  });
}

export function ChatPanel({
  conversationId,
  userId,
  title,
  otherUsername,
  initialMutedUntil = null,
  showOnlineStatus,
  showReadReceipts,
  onConversationChange,
  onLatestMessage,
  onMuteChange,
}: {
  conversationId: string;
  userId: string;
  title: string;
  otherUsername?: string;
  initialMutedUntil?: string | null;
  showOnlineStatus: boolean;
  showReadReceipts: boolean;
  onConversationChange: (id: string) => void;
  onLatestMessage?: (conversationId: string, preview: string, createdAt: string, mine: boolean) => void;
  onMuteChange?: (conversationId: string, mutedUntil: string | null) => void;
}) {
  const draftKey = `nexora:draft:${userId}:${conversationId}`;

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
  const [matchIndex, setMatchIndex] = useState(0);
  const [pinnedIndex, setPinnedIndex] = useState(0);
  const [reply, setReply] = useState<ChatMessage | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [openReactId, setOpenReactId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [draggingFile, setDraggingFile] = useState(false);
  const [lightbox, setLightbox] = useState<{ url: string; name: string } | null>(null);

  const [typing, setTyping] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [mutedUntil, setMutedUntil] = useState<string | null>(initialMutedUntil);
  const [otherReadAt, setOtherReadAt] = useState<string | null>(null);
  const [otherSharesReadReceipts, setOtherSharesReadReceipts] = useState(false);
  const [unseenCount, setUnseenCount] = useState(0);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const messageNodeMap = useRef<Map<string, HTMLElement>>(new Map());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const discardRecordingRef = useRef(false);
  const chunksRef = useRef<Blob[]>([]);
  const typingTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef(0);
  const nearBottomRef = useRef(true);
  const supabaseRef = useRef<ReturnType<typeof createSupabaseBrowserClient> | null>(null);

  const getSupabase = useCallback(
    () => supabaseRef.current ?? (supabaseRef.current = createSupabaseBrowserClient()),
    [],
  );

  // Restore draft per conversation
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(draftKey);
      if (saved) setBody(saved);
    } catch {
      // Ignore storage access errors
    }
  }, [draftKey]);

  // Persist draft per conversation
  useEffect(() => {
    try {
      if (body) window.localStorage.setItem(draftKey, body);
      else window.localStorage.removeItem(draftKey);
    } catch {
      // Ignore storage access errors
    }
  }, [body, draftKey]);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [body]);

  const isNearBottom = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }, []);

  const scrollToBottom = useCallback((smooth = true) => {
    setUnseenCount(0);
    nearBottomRef.current = true;
    window.requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'end' });
    });
  }, []);

  const jumpToMessage = useCallback((messageId: string) => {
    const node = messageNodeMap.current.get(messageId);
    if (!node) return;
    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setFlashId(messageId);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlashId(null), 1600);
  }, []);

  const hydrateExtras = useCallback(
    async (rows: ChatMessage[]) => {
      const realRows = rows.filter((r) => !r._tempId);
      if (!realRows.length) return;
      const supabase = getSupabase();
      const messageIds = realRows.map((r) => r.id);
      const senderIds = [...new Set(realRows.map((r) => r.sender_id).filter(Boolean))];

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

  // Plain scalar select only (never fragile nested PostgREST embeds) so PGRST200 can never break chat.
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
          setMatchIndex(0);
          if (!cleaned) scrollToBottom(false);
        }

        await hydrateExtras(page);
      } catch {
        setError('Messages could not be loaded. Check your connection and try again.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [conversationId, getSupabase, hydrateExtras, scrollToBottom],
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

  // Voice recording elapsed timer
  useEffect(() => {
    if (!recording) {
      setRecordingSec(0);
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      return;
    }
    recordTimerRef.current = window.setInterval(() => {
      setRecordingSec((s) => s + 1);
    }, 1000);
    return () => {
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
    };
  }, [recording]);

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
              // Reconcile optimistic duplicate if this row belongs to current user
              const withoutMatchingTemp =
                payload.eventType === 'INSERT' && row.sender_id === userId
                  ? current.filter((item) => !(item._tempId && item.body === row.body))
                  : current;
              if (withoutMatchingTemp.some((item) => item.id === row.id)) {
                return withoutMatchingTemp.map((item) => (item.id === row.id ? { ...item, ...row, _status: 'sent' as const } : item));
              }
              return [...withoutMatchingTemp, { ...row, _status: 'sent' as const }].sort((a, b) =>
                a.created_at.localeCompare(b.created_at),
              );
            });
            if (payload.eventType === 'INSERT') {
              void hydrateExtras([row]);
              onLatestMessage?.(conversationId, previewTextFor(row), row.created_at, row.sender_id === userId);
              if (nearBottomRef.current || row.sender_id === userId) {
                scrollToBottom(true);
              } else {
                setUnseenCount((n) => n + 1);
              }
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
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      if (recorderRef.current?.state === 'recording') {
        discardRecordingRef.current = true;
        recorderRef.current.stop();
      }
    };
  }, [conversationId, getSupabase, hydrateExtras, onLatestMessage, scrollToBottom, showOnlineStatus, showReadReceipts, userId]);

  const replyLookup = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.pinned_at && !m.deleted_at),
    [messages],
  );

  const searchMatches = useMemo(() => {
    if (!activeSearch) return [];
    const q = activeSearch.toLowerCase();
    return messages.filter((m) => !m.deleted_at && m.body.toLowerCase().includes(q)).map((m) => m.id);
  }, [activeSearch, messages]);

  const latestOwnMessageId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].sender_id === userId && !messages[i].deleted_at) return messages[i].id;
    }
    return null;
  }, [messages, userId]);

  const isMuted = Boolean(mutedUntil && new Date(mutedUntil).getTime() > Date.now());
  const charCount = Array.from(body).length;

  async function send(retryTemp?: ChatMessage) {
    const rawText = retryTemp ? retryTemp.body : body;
    const text = rawText.trim();
    if (!text || busy) return;
    if (Array.from(text).length > MAX_MESSAGE_CHARS) {
      setError('Messages must be 10,000 characters or fewer.');
      return;
    }

    const tempId = retryTemp?._tempId ?? `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const replyId = retryTemp ? retryTemp.reply_to_id : reply?.id ?? null;
    const nowIso = new Date().toISOString();

    setBusy(true);
    setError('');
    if (!retryTemp) {
      setBody('');
      setShowEmojiPicker(false);
    }

    const optimistic: ChatMessage = {
      id: tempId,
      _tempId: tempId,
      _status: 'sending',
      body: text,
      message_type: 'text',
      sender_id: userId,
      created_at: nowIso,
      edited_at: null,
      deleted_at: null,
      pinned_at: null,
      reply_to_id: replyId,
    };

    setMessages((prev) =>
      retryTemp
        ? prev.map((m) => (m._tempId === tempId ? { ...m, _status: 'sending' as const } : m))
        : [...prev, optimistic],
    );
    scrollToBottom(true);

    try {
      const { data: inserted, error: sendError } = await getSupabase()
        .from('nexora_messages')
        .insert({
          conversation_id: conversationId,
          sender_id: userId,
          body: text,
          message_type: 'text',
          reply_to_id: replyId,
        })
        .select('id,body,message_type,sender_id,created_at,edited_at,deleted_at,pinned_at,reply_to_id')
        .single();

      if (sendError || !inserted) {
        setMessages((prev) => prev.map((m) => (m._tempId === tempId ? { ...m, _status: 'failed' as const } : m)));
        setError('Message could not be sent. Tap Retry on the message or try again.');
        if (!retryTemp) setBody(text);
      } else {
        trackAppwriteEvent('message_sent', { message_type: 'text' });
        const confirmed = { ...(inserted as ChatMessage), _status: 'sent' as const };
        setMessages((prev) => {
          const filtered = prev.filter((m) => m._tempId !== tempId && m.id !== confirmed.id);
          return [...filtered, confirmed].sort((a, b) => a.created_at.localeCompare(b.created_at));
        });
        onLatestMessage?.(conversationId, previewTextFor(confirmed), confirmed.created_at, true);
        if (!retryTemp) setReply(null);
      }
    } catch {
      setMessages((prev) => prev.map((m) => (m._tempId === tempId ? { ...m, _status: 'failed' as const } : m)));
      setError('Message could not be sent. Tap Retry on the message or try again.');
      if (!retryTemp) setBody(text);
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
      onLatestMessage?.(conversationId, previewTextFor({ body: '', message_type: type, deleted_at: null }), new Date().toISOString(), true);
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

  async function toggleVoiceRecording(discard = false) {
    if (recording) {
      discardRecordingRef.current = discard;
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia || !('MediaRecorder' in window)) {
        setError('Voice notes are not supported by this browser.');
        return;
      }
      discardRecordingRef.current = false;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const shouldDiscard = discardRecordingRef.current;
        discardRecordingRef.current = false;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;
        if (!shouldDiscard && blob.size) {
          const file = new File([blob], `voice-note-${Date.now()}.webm`, { type: blob.type || 'audio/webm' });
          void uploadFile(file);
        }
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
    if (message._tempId) return;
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
    setOpenReactId(null);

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
    const editedAt = new Date().toISOString();
    const { error: e } = await getSupabase()
      .from('nexora_messages')
      .update({ body: next, edited_at: editedAt })
      .eq('id', message.id)
      .eq('sender_id', userId);
    if (e) {
      setError('Message could not be updated. Refresh and try again.');
      return;
    }
    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, body: next, edited_at: editedAt } : m)),
    );
    setEditingId(null);
    setEditingText('');
  }

  async function confirmRemove(message: ChatMessage) {
    const deletedAt = new Date().toISOString();
    const { error: e } = await getSupabase()
      .from('nexora_messages')
      .update({ body: 'Message deleted', deleted_at: deletedAt })
      .eq('id', message.id)
      .eq('sender_id', userId);
    if (e) {
      setError('Message could not be deleted. Refresh and try again.');
      return;
    }
    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, body: 'Message deleted', deleted_at: deletedAt } : m)),
    );
    setConfirmDeleteId(null);
  }

  async function pin(message: ChatMessage) {
    if (message._tempId) return;
    const nextPinned = message.pinned_at ? null : new Date().toISOString();
    const { error: e } = await getSupabase().rpc('set_message_pinned', {
      p_message_id: message.id,
      p_pinned: Boolean(nextPinned),
    });
    if (e) setError('Message could not be pinned. Refresh and try again.');
    else {
      setMessages((prev) =>
        prev.map((m) => (m.id === message.id ? { ...m, pinned_at: nextPinned } : m)),
      );
    }
  }

  async function copyMessage(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(message.body);
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === message.id ? null : cur)), 1400);
    } catch {
      setError('Could not copy message text.');
    }
  }

  async function memberSetting(field: 'muted_until' | 'archived_at', value: string | null) {
    const { error: e } = await getSupabase()
      .from('nexora_conversation_members')
      .update({ [field]: value })
      .eq('conversation_id', conversationId)
      .eq('profile_id', userId);
    if (e) {
      setError('Conversation setting could not be changed. Refresh and try again.');
      return;
    }
    if (field === 'muted_until') {
      setMutedUntil(value);
      onMuteChange?.(conversationId, value);
    } else if (field === 'archived_at' && value) {
      onConversationChange('');
    }
  }

  function insertEmoji(emoji: string) {
    const el = textareaRef.current;
    if (!el) {
      setBody((prev) => prev + emoji);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = `${body.slice(0, start)}${emoji}${body.slice(end)}`;
    setBody(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  }

  function handleComposerKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
      return;
    }
    if (e.key === 'Escape') {
      if (showEmojiPicker) setShowEmojiPicker(false);
      else if (reply) setReply(null);
      return;
    }
    if (e.key === 'ArrowUp' && !body && latestOwnMessageId) {
      const target = messages.find((m) => m.id === latestOwnMessageId && m.message_type === 'text' && !m._tempId);
      if (target) {
        e.preventDefault();
        setEditingId(target.id);
        setEditingText(target.body);
      }
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const items = Array.from(e.clipboardData?.items ?? []);
    const fileItem = items.find((item) => item.kind === 'file');
    if (fileItem) {
      const file = fileItem.getAsFile();
      if (file) {
        e.preventDefault();
        void uploadFile(file);
      }
    }
  }

  function handleDrop(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    setDraggingFile(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) void uploadFile(file);
  }

  const activePinned = pinnedMessages.length ? pinnedMessages[pinnedIndex % pinnedMessages.length] : null;

  return (
    <section
      className="panel chat-panel-shell"
      onDragOver={(e) => {
        e.preventDefault();
        if (!draggingFile) setDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDraggingFile(false);
      }}
      onDrop={handleDrop}
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 580,
        maxHeight: 790,
        overflow: 'hidden',
        border: draggingFile ? '1px dashed rgba(255,215,0,.7)' : undefined,
      }}
    >
      {draggingFile && (
        <div
          aria-live="polite"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 20,
            background: 'rgba(10,10,18,.86)',
            display: 'grid',
            placeItems: 'center',
            pointerEvents: 'none',
          }}
        >
          <div style={{ textAlign: 'center', padding: 24, borderRadius: 16, border: '1px dashed #ffd700' }}>
            <strong style={{ color: '#ffd700', fontSize: 16 }}>Drop file to send</strong>
            <p className="subtle" style={{ fontSize: 12, margin: '6px 0 0' }}>Images, video, audio or PDF up to 20 MB</p>
          </div>
        </div>
      )}

      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
          onClick={() => setLightbox(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'rgba(0,0,0,.88)',
            display: 'grid',
            placeItems: 'center',
            padding: 20,
          }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: 'min(94vw, 900px)', display: 'grid', gap: 10 }}>
            <Image
              src={lightbox.url}
              alt={lightbox.name}
              width={900}
              height={600}
              unoptimized
              style={{ width: '100%', height: 'auto', maxHeight: '78vh', objectFit: 'contain', borderRadius: 12 }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <span className="subtle" style={{ fontSize: 12 }}>{lightbox.name}</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <a href={lightbox.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ minHeight: 34, padding: '0 12px', fontSize: 12 }}>
                  Open / Save
                </a>
                <button type="button" className="btn btn-primary" style={{ minHeight: 34, padding: '0 12px', fontSize: 12 }} onClick={() => setLightbox(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <header
        style={{
          padding: '13px 16px',
          borderBottom: '1px solid var(--color-border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div
            aria-hidden="true"
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              flexShrink: 0,
              display: 'grid',
              placeItems: 'center',
              fontSize: 12,
              fontWeight: 700,
              background: 'rgba(255,215,0,.15)',
              color: '#ffd700',
              border: '1px solid rgba(255,215,0,.28)',
              position: 'relative',
            }}
          >
            {initialsOf(title)}
            {onlineCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 0,
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  background: '#22c55e',
                  border: '2px solid var(--bg-surface, #12101a)',
                }}
              />
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {otherUsername ? (
                <Link href={`/profile/${otherUsername}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                  {title}
                </Link>
              ) : (
                title
              )}
            </strong>
            <div className="subtle" style={{ fontSize: 11 }} role="status" aria-live="polite">
              {typing
                ? 'typing…'
                : onlineCount > 0
                  ? `${onlineCount} online`
                  : isMuted
                    ? 'Muted'
                    : otherUsername
                      ? `@${otherUsername}`
                      : 'Conversation'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className="icon-button"
            aria-label={isMuted ? 'Unmute conversation' : 'Mute conversation for 24 hours'}
            aria-pressed={isMuted}
            title={isMuted ? 'Unmute conversation' : 'Mute for 24 hours'}
            style={{ color: isMuted ? '#ffd700' : undefined }}
            onClick={() =>
              void memberSetting('muted_until', isMuted ? null : new Date(Date.now() + 86_400_000).toISOString())
            }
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

      {activePinned && (
        <div
          style={{
            padding: '8px 14px',
            borderBottom: '1px solid rgba(255,215,0,.22)',
            background: 'rgba(255,215,0,.06)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            fontSize: 12,
          }}
        >
          <button
            type="button"
            onClick={() => jumpToMessage(activePinned.id)}
            style={{
              background: 'none',
              border: 0,
              padding: 0,
              color: 'inherit',
              textAlign: 'left',
              cursor: 'pointer',
              flex: 1,
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            <strong style={{ color: '#ffd700', marginRight: 6 }}>
              Pinned{pinnedMessages.length > 1 ? ` ${(pinnedIndex % pinnedMessages.length) + 1}/${pinnedMessages.length}` : ''}:
            </strong>
            <span>{previewTextFor(activePinned)}</span>
          </button>
          {pinnedMessages.length > 1 && (
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: 24, padding: '0 8px', fontSize: 11, flexShrink: 0 }}
              onClick={() => {
                const nextIdx = (pinnedIndex + 1) % pinnedMessages.length;
                setPinnedIndex(nextIdx);
                jumpToMessage(pinnedMessages[nextIdx].id);
              }}
            >
              Next
            </button>
          )}
        </div>
      )}

      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--color-border)', display: 'flex', gap: 6, alignItems: 'center' }}>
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
        {activeSearch && searchMatches.length > 0 && (
          <>
            <span className="subtle" style={{ fontSize: 11, flexShrink: 0 }}>
              {(matchIndex % searchMatches.length) + 1}/{searchMatches.length}
            </span>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: 30, padding: '0 6px', fontSize: 11 }}
              aria-label="Previous search match"
              onClick={() => {
                const nextIdx = (matchIndex - 1 + searchMatches.length) % searchMatches.length;
                setMatchIndex(nextIdx);
                jumpToMessage(searchMatches[nextIdx]);
              }}
            >
              ↑
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: 30, padding: '0 6px', fontSize: 11 }}
              aria-label="Next search match"
              onClick={() => {
                const nextIdx = (matchIndex + 1) % searchMatches.length;
                setMatchIndex(nextIdx);
                jumpToMessage(searchMatches[nextIdx]);
              }}
            >
              ↓
            </button>
          </>
        )}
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

      <div
        ref={scrollRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Conversation messages"
        onScroll={() => {
          const near = isNearBottom();
          nearBottomRef.current = near;
          if (near && unseenCount > 0) setUnseenCount(0);
        }}
        style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'grid', alignContent: 'start', gap: 6 }}
      >
        {hasMore && !loading && (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ justifySelf: 'center', minHeight: 32, padding: '0 14px', fontSize: 12, marginBottom: 8 }}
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
          messages.map((message, idx) => {
            const prev = idx > 0 ? messages[idx - 1] : null;
            const showDayDivider = !prev || dayKey(prev.created_at) !== dayKey(message.created_at);
            const groupedWithPrev = Boolean(
              !showDayDivider &&
                prev &&
                prev.sender_id === message.sender_id &&
                new Date(message.created_at).getTime() - new Date(prev.created_at).getTime() < GROUP_WINDOW_MS,
            );

            const mine = message.sender_id === userId;
            const sender = profileMap[message.sender_id];
            const senderName = sender?.display_name ?? 'Member';
            const replied = message.reply_to_id ? replyLookup.get(message.reply_to_id) : undefined;
            const attachment = attachmentMap[message.id]?.[0];
            const mediaUrl = attachment ? `/api/media/${attachment.file_id}?message=${message.id}` : null;
            const reactions = reactionMap[message.id] ?? [];
            const isFlashed = flashId === message.id;
            const isReadByOther = Boolean(
              mine &&
                message.id === latestOwnMessageId &&
                otherSharesReadReceipts &&
                otherReadAt &&
                new Date(otherReadAt) >= new Date(message.created_at),
            );

            const reactionGroups = new Map<string, { count: number; byMe: boolean }>();
            for (const r of reactions) {
              const cur = reactionGroups.get(r.reaction) ?? { count: 0, byMe: false };
              reactionGroups.set(r.reaction, {
                count: cur.count + 1,
                byMe: cur.byMe || r.profile_id === userId,
              });
            }

            return (
              <Fragment key={message.id}>
                {showDayDivider && (
                  <div
                    role="separator"
                    aria-label={formatDayLabel(message.created_at)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      margin: '12px 0 8px',
                      fontSize: 11,
                      color: 'var(--ink-400)',
                    }}
                  >
                    <span aria-hidden="true" style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
                    <span>{formatDayLabel(message.created_at)}</span>
                    <span aria-hidden="true" style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
                  </div>
                )}

                <article
                  ref={(el) => {
                    if (el) messageNodeMap.current.set(message.id, el);
                    else messageNodeMap.current.delete(message.id);
                  }}
                  style={{
                    justifySelf: mine ? 'end' : 'start',
                    marginTop: groupedWithPrev ? 0 : 8,
                    maxWidth: 'min(90%, 540px)',
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: 8,
                  }}
                >
                  {!mine && (
                    <div
                      aria-hidden="true"
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        flexShrink: 0,
                        visibility: groupedWithPrev ? 'hidden' : 'visible',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 10,
                        fontWeight: 700,
                        background: 'rgba(255,255,255,.08)',
                        color: 'var(--ink-200)',
                      }}
                    >
                      {initialsOf(senderName)}
                    </div>
                  )}

                  <div
                    style={{
                      padding: '9px 13px',
                      borderRadius: mine ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                      background: isFlashed
                        ? 'rgba(255,215,0,.22)'
                        : mine
                          ? 'rgba(255,215,0,.11)'
                          : 'rgba(255,255,255,.055)',
                      border: `1px solid ${
                        isFlashed
                          ? '#ffd700'
                          : message._status === 'failed'
                            ? 'rgba(248,113,113,.65)'
                            : message.pinned_at
                              ? 'rgba(255,215,0,.45)'
                              : 'var(--color-border)'
                      }`,
                      transition: 'background 0.25s ease, border-color 0.25s ease',
                      opacity: message._status === 'sending' ? 0.72 : 1,
                      minWidth: 0,
                    }}
                  >
                    {!mine && !groupedWithPrev && (
                      <div className="subtle" style={{ fontSize: 11, fontWeight: 600, marginBottom: 3 }}>
                        {senderName}
                      </div>
                    )}

                    {message.reply_to_id && (
                      <button
                        type="button"
                        onClick={() => message.reply_to_id && jumpToMessage(message.reply_to_id)}
                        style={{
                          display: 'block',
                          width: '100%',
                          textAlign: 'left',
                          background: 'rgba(255,255,255,.04)',
                          border: 0,
                          borderLeft: '2px solid var(--gold-400)',
                          borderRadius: 4,
                          padding: '4px 8px',
                          marginBottom: 6,
                          fontSize: 11,
                          color: 'var(--ink-300)',
                          cursor: 'pointer',
                        }}
                      >
                        {replied ? previewTextFor(replied) : 'Earlier message'}
                      </button>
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
                      <button
                        type="button"
                        onClick={() => setLightbox({ url: mediaUrl, name: attachment?.file_name ?? 'Shared image' })}
                        style={{ background: 'none', border: 0, padding: 0, cursor: 'zoom-in', display: 'block', width: '100%' }}
                      >
                        <Image
                          src={mediaUrl}
                          alt={attachment?.file_name ?? 'Shared image'}
                          width={520}
                          height={260}
                          unoptimized
                          style={{ width: '100%', height: 'auto', maxHeight: 280, objectFit: 'contain', borderRadius: 8 }}
                        />
                      </button>
                    ) : message.message_type === 'video' && mediaUrl ? (
                      <video src={mediaUrl} controls style={{ maxWidth: '100%', maxHeight: 280, borderRadius: 8 }} />
                    ) : message.message_type === 'voice' && mediaUrl ? (
                      <audio src={mediaUrl} controls style={{ maxWidth: '100%' }} />
                    ) : message.message_type === 'file' && mediaUrl ? (
                      <a href={mediaUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                        {attachment?.file_name ?? 'Download file'}
                      </a>
                    ) : (
                      <p style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.45 }}>
                        {renderRichBody(message.body, activeSearch)}
                      </p>
                    )}

                    {reactionGroups.size > 0 && (
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
                        {[...reactionGroups.entries()].map(([emoji, info]) => (
                          <button
                            key={emoji}
                            type="button"
                            aria-pressed={info.byMe}
                            aria-label={`${emoji} ${info.count}${info.byMe ? ', including you' : ''}`}
                            onClick={() => void reactTo(message, emoji)}
                            style={{
                              borderRadius: 999,
                              padding: '2px 7px',
                              fontSize: 11,
                              cursor: 'pointer',
                              border: `1px solid ${info.byMe ? 'rgba(255,215,0,.6)' : 'var(--color-border)'}`,
                              background: info.byMe ? 'rgba(255,215,0,.16)' : 'rgba(255,255,255,.04)',
                              color: 'inherit',
                            }}
                          >
                            {emoji} {info.count}
                          </button>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 5, alignItems: 'center' }}>
                      <span className="subtle" style={{ fontSize: 10 }}>
                        {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {message.edited_at && !message.deleted_at && (
                        <span className="subtle" style={{ fontSize: 10 }}>edited</span>
                      )}
                      {message.pinned_at && <span className="tag" style={{ fontSize: 9 }}>Pinned</span>}
                      {mine && message._status === 'sending' && (
                        <span className="subtle" style={{ fontSize: 10 }}>Sending…</span>
                      )}
                      {mine && message._status === 'failed' && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ minHeight: 20, padding: '0 6px', fontSize: 10, color: '#f87171' }}
                          onClick={() => void send(message)}
                        >
                          Failed · Retry
                        </button>
                      )}
                      {mine && (!message._status || message._status === 'sent') && (
                        <span className="subtle" style={{ fontSize: 10, color: isReadByOther ? '#ffd700' : undefined }}>
                          {isReadByOther ? '✓✓ Read' : message.id === latestOwnMessageId ? '✓ Sent' : ''}
                        </span>
                      )}

                      {!message._tempId && !message.deleted_at && (
                        <>
                          <button type="button" className="btn btn-ghost" style={{ minHeight: 22, padding: '0 4px', fontSize: 10 }} onClick={() => setReply(message)}>
                            Reply
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            style={{ minHeight: 22, padding: '0 4px', fontSize: 10 }}
                            aria-expanded={openReactId === message.id}
                            onClick={() => setOpenReactId((cur) => (cur === message.id ? null : message.id))}
                          >
                            React
                          </button>
                          {message.message_type === 'text' && (
                            <button type="button" className="btn btn-ghost" style={{ minHeight: 22, padding: '0 4px', fontSize: 10 }} onClick={() => void copyMessage(message)}>
                              {copiedId === message.id ? 'Copied' : 'Copy'}
                            </button>
                          )}
                          <button type="button" className="btn btn-ghost" style={{ minHeight: 22, padding: '0 4px', fontSize: 10 }} onClick={() => void pin(message)}>
                            {message.pinned_at ? 'Unpin' : 'Pin'}
                          </button>
                          {!mine && <ReportButton type="message" id={message.id} label="Report" />}
                          {mine && (
                            <>
                              {message.message_type === 'text' && (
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
                              )}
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
                        </>
                      )}
                    </div>

                    {openReactId === message.id && (
                      <div style={{ display: 'flex', gap: 4, marginTop: 6, padding: '4px 6px', borderRadius: 999, background: 'rgba(0,0,0,.35)', border: '1px solid var(--color-border)', width: 'fit-content' }}>
                        {QUICK_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            className="btn btn-ghost"
                            style={{ minHeight: 24, padding: '0 5px', fontSize: 14 }}
                            aria-label={`React ${emoji}`}
                            onClick={() => void reactTo(message, emoji)}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              </Fragment>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {unseenCount > 0 && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => scrollToBottom(true)}
          style={{
            position: 'absolute',
            right: 18,
            bottom: 86,
            zIndex: 10,
            minHeight: 34,
            padding: '0 12px',
            fontSize: 12,
            borderRadius: 999,
            boxShadow: '0 6px 20px rgba(0,0,0,.45)',
          }}
        >
          ↓ {unseenCount} new {unseenCount === 1 ? 'message' : 'messages'}
        </button>
      )}

      {reply && (
        <div style={{ padding: '8px 14px', borderTop: '1px solid var(--color-border)', fontSize: 12, color: 'var(--ink-300)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Replying to: {previewTextFor(reply)}
          </span>
          <button type="button" className="btn btn-ghost" style={{ minHeight: 28, padding: '0 8px', fontSize: 11 }} onClick={() => setReply(null)}>
            Cancel
          </button>
        </div>
      )}

      {showEmojiPicker && (
        <div
          role="dialog"
          aria-label="Emoji picker"
          style={{
            padding: '8px 12px',
            borderTop: '1px solid var(--color-border)',
            background: 'rgba(18,16,28,.95)',
            display: 'grid',
            gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
            gap: 4,
          }}
        >
          {PICKER_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: 32, padding: 0, fontSize: 18 }}
              aria-label={`Insert ${emoji}`}
              onClick={() => insertEmoji(emoji)}
            >
              {emoji}
            </button>
          ))}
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
          alignItems: 'flex-end',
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
          disabled={busy || recording}
        >
          +
        </button>
        <button
          type="button"
          className="icon-button"
          style={{ flexShrink: 0 }}
          title="Emoji picker"
          aria-label="Toggle emoji picker"
          aria-expanded={showEmojiPicker}
          onClick={() => setShowEmojiPicker((v) => !v)}
          disabled={recording}
        >
          ☺
        </button>
        <button
          type="button"
          className="icon-button"
          style={{ flexShrink: 0, color: recording ? '#f87171' : undefined }}
          title={recording ? 'Stop and send voice note' : 'Record voice note'}
          aria-label={recording ? 'Stop and send voice note' : 'Record voice note'}
          onClick={() => void toggleVoiceRecording(false)}
          disabled={busy}
        >
          {recording ? '■' : '●'}
        </button>
        {recording && (
          <button
            type="button"
            className="btn btn-ghost"
            style={{ flexShrink: 0, minHeight: 38, padding: '0 8px', fontSize: 11, color: '#f87171' }}
            onClick={() => void toggleVoiceRecording(true)}
          >
            Discard
          </button>
        )}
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
        <textarea
          ref={textareaRef}
          id="message-composer"
          className="input"
          rows={1}
          style={{
            flex: 1,
            minWidth: 0,
            resize: 'none',
            minHeight: 40,
            maxHeight: 132,
            paddingTop: 9,
            paddingBottom: 9,
            lineHeight: 1.35,
          }}
          maxLength={MAX_MESSAGE_CHARS}
          aria-label="Message"
          value={body}
          onKeyDown={handleComposerKeyDown}
          onPaste={handlePaste}
          onChange={(e) => {
            setBody(e.target.value);
            const now = Date.now();
            if (now - lastTypingSentRef.current > 1200) {
              lastTypingSentRef.current = now;
              void channelRef.current?.send({ type: 'broadcast', event: 'typing', payload: { userId } });
            }
          }}
          placeholder={recording ? `Recording… ${formatDuration(recordingSec)}` : 'Write a message…'}
        />
        <button
          className="btn btn-primary"
          style={{ flexShrink: 0, padding: '0 14px', minHeight: 40 }}
          type="submit"
          disabled={busy || recording || !body.trim()}
          aria-busy={busy}
        >
          Send
        </button>
      </form>

      {(charCount > 200 || (otherSharesReadReceipts && otherReadAt)) && (
        <div
          className="subtle"
          style={{
            fontSize: 10,
            display: 'flex',
            justifyContent: 'space-between',
            padding: '0 14px 8px',
          }}
        >
          <span style={{ color: charCount > 9000 ? '#f87171' : undefined }}>
            {charCount > 200 ? `${charCount.toLocaleString()} / 10,000` : ''}
          </span>
          <span>
            {otherSharesReadReceipts && otherReadAt
              ? `Last read ${new Date(otherReadAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : ''}
          </span>
        </div>
      )}
    </section>
  );
}
