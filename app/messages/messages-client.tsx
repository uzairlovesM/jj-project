'use client';

import type { FormEvent } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChatPanel } from './chat-panel';
import { ErrorNotice } from '@/components/error-notice';
import { NexoraIcon } from '@/components/ui/nexora-icon';

type Conversation = {
  id: string;
  title: string;
  conversation_type: string;
  updated_at: string;
  otherName?: string;
  otherUsername?: string;
  lastMessagePreview?: string;
  lastMessageMine?: boolean;
  unread?: boolean;
  mutedUntil?: string | null;
};

type Profile = { id: string; username: string; display_name: string };
type MessageRequest = { id: string; initial_message: string; senderName?: string };
type InboxFilter = 'all' | 'direct' | 'group' | 'unread';

function initialsOf(label: string) {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function formatRelativeTime(iso: string) {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 45) return 'now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86_400) return `${Math.floor(diffSec / 3600)}h`;
  const days = Math.floor(diffSec / 86_400);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function MessagesClient({
  initialConversations,
  userId,
  requests,
  showOnlineStatus,
  showReadReceipts,
  initialConversation,
}: {
  initialConversations: Conversation[];
  userId: string;
  requests: MessageRequest[];
  showOnlineStatus: boolean;
  showReadReceipts: boolean;
  initialConversation?: string;
}) {
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>(initialConversations);
  const [activeId, setActiveId] = useState<string>(
    initialConversation && initialConversations.some((item) => item.id === initialConversation)
      ? initialConversation
      : '',
  );
  const [inboxQuery, setInboxQuery] = useState('');
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [people, setPeople] = useState<Profile[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(true);
  const [selected, setSelected] = useState<string[]>([]);
  const [friendSearch, setFriendSearch] = useState('');
  const [groupTitle, setGroupTitle] = useState('');
  const [showGroup, setShowGroup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [requestBusy, setRequestBusy] = useState('');
  const [draftMap, setDraftMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const next: Record<string, boolean> = {};
      for (const conv of conversations) {
        const val = window.localStorage.getItem(`nexora:draft:${userId}:${conv.id}`);
        if (val && val.trim().length > 0) next[conv.id] = true;
      }
      setDraftMap(next);
    } catch {
      // Ignore storage access errors in restricted browsing modes
    }
  }, [conversations, userId, activeId]);

  // On desktop auto-select first conversation; on mobile keep full Inbox list first unless deep-linked
  useEffect(() => {
    if (activeId || !initialConversations.length) return;
    if (typeof window !== 'undefined' && window.innerWidth >= 900) {
      setActiveId(initialConversations[0].id);
    }
  }, [activeId, initialConversations]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/friends', { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Friends could not be loaded.');
        if (Array.isArray(data.friendProfiles)) setPeople(data.friendProfiles);
      })
      .catch((err) => {
        if (err instanceof Error && err.name !== 'AbortError') {
          setError('Friends could not be loaded. Check your connection and refresh to retry.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPeopleLoading(false);
      });
    return () => controller.abort();
  }, []);

  const selectConversation = useCallback((id: string) => {
    setActiveId(id);
    if (id) {
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, unread: false } : c)));
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (id) url.searchParams.set('conversation', id);
      else url.searchParams.delete('conversation');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const handleLatestMessage = useCallback(
    (conversationId: string, preview: string, createdAt: string, mine: boolean) => {
      setConversations((prev) => {
        const updated = prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                lastMessagePreview: preview,
                lastMessageMine: mine,
                updated_at: createdAt,
                unread: c.id === activeId ? false : !mine,
              }
            : c,
        );
        return updated.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
      });
    },
    [activeId],
  );

  const handleMuteChange = useCallback((conversationId: string, mutedUntil: string | null) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, mutedUntil } : c)),
    );
  }, []);

  const unreadCount = useMemo(
    () => conversations.filter((c) => c.unread).length,
    [conversations],
  );

  const filteredConversations = useMemo(() => {
    const q = inboxQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filter === 'direct' && c.conversation_type !== 'direct') return false;
      if (filter === 'group' && c.conversation_type !== 'group') return false;
      if (filter === 'unread' && !c.unread) return false;
      if (!q) return true;
      const hay = `${c.title} ${c.otherName ?? ''} ${c.otherUsername ?? ''} ${c.lastMessagePreview ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [conversations, filter, inboxQuery]);

  const filteredPeople = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    if (!q) return people;
    return people.filter(
      (p) => p.display_name.toLowerCase().includes(q) || p.username.toLowerCase().includes(q),
    );
  }, [friendSearch, people]);

  const active = conversations.find((item) => item.id === activeId);

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: groupTitle, memberIds: selected }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Group could not be created.');
      router.push(`/messages?conversation=${payload.conversationId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Group could not be created.');
    } finally {
      setBusy(false);
    }
  }

  async function respond(requestId: string, action: 'accept' | 'decline') {
    if (requestBusy) return;
    setRequestBusy(requestId);
    setError('');
    try {
      const response = await fetch('/api/message-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, action }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error || 'Request could not be updated.');
        return;
      }
      if (payload.conversationId) router.push(`/messages?conversation=${payload.conversationId}`);
      else router.refresh();
    } catch {
      setError('The message request could not be updated. Check your connection and try again.');
    } finally {
      setRequestBusy('');
    }
  }

  return (
    <div className={`msg-shell nx-enter${active ? ' has-active-chat' : ''}`}>
      <aside className="msg-sidebar" aria-label="Conversations inbox">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 className="display" style={{ fontSize: 25, margin: 0 }}>Inbox</h2>
            {unreadCount > 0 && (
              <span
                aria-label={`${unreadCount} unread conversations`}
                style={{
                  padding: '2px 8px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  background: 'linear-gradient(135deg, #ffd700, #f59e0b)',
                  color: '#140f1d',
                }}
              >
                {unreadCount}
              </span>
            )}
          </div>
          <button
            className="btn btn-secondary"
            type="button"
            style={{ minHeight: 34, padding: '0 11px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 5 }}
            onClick={() => setShowGroup((v) => !v)}
          >
            <NexoraIcon name={showGroup ? 'close' : 'plus'} size={14} />
            {showGroup ? 'Close' : 'Group'}
          </button>
        </div>

        {showGroup && (
          <form
            onSubmit={createGroup}
            className="msg-sheet-in"
            style={{
              marginTop: 12,
              padding: 12,
              borderRadius: 14,
              border: '1px solid rgba(255,215,0,.22)',
              background: 'rgba(255,255,255,.035)',
            }}
          >
            <div className="field">
              <label htmlFor="group-name">Group name</label>
              <input
                id="group-name"
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                placeholder="Weekend Quiz Squad"
                required
                maxLength={80}
              />
            </div>
            <div className="field">
              <label htmlFor="group-friend-search">Choose friends ({selected.length} selected)</label>
              <input
                id="group-friend-search"
                className="input"
                style={{ marginBottom: 8 }}
                value={friendSearch}
                onChange={(e) => setFriendSearch(e.target.value)}
                placeholder="Filter friends…"
              />
              <div style={{ maxHeight: 150, overflowY: 'auto', display: 'grid', gap: 7 }}>
                {peopleLoading ? (
                  <p className="muted" role="status" style={{ fontSize: 12 }}>Loading friends…</p>
                ) : filteredPeople.length === 0 ? (
                  <p className="muted" style={{ fontSize: 12 }}>No matching friends available.</p>
                ) : (
                  filteredPeople.map((person) => (
                    <label key={person.id} style={{ display: 'flex', gap: 8, fontSize: 13, alignItems: 'center', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={selected.includes(person.id)}
                        onChange={(e) =>
                          setSelected((current) =>
                            e.target.checked
                              ? [...current, person.id]
                              : current.filter((id) => id !== person.id),
                          )
                        }
                      />
                      <span>{person.display_name}</span>
                      <span className="subtle">@{person.username}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
            <button
              className="btn btn-primary"
              type="submit"
              style={{ width: '100%', minHeight: 38 }}
              disabled={busy || peopleLoading || selected.length < 2}
            >
              {busy ? 'Creating…' : 'Create group'}
            </button>
          </form>
        )}

        <div className="msg-input-wrap" style={{ marginTop: 12, paddingLeft: 10 }}>
          <NexoraIcon name="search" size={15} style={{ opacity: 0.55, flexShrink: 0, alignSelf: 'center' }} />
          <label htmlFor="inbox-search" className="sr-only">Search conversations</label>
          <input
            id="inbox-search"
            style={{
              flex: 1,
              minWidth: 0,
              background: 'transparent',
              border: 0,
              outline: 'none',
              color: 'inherit',
              fontSize: 13,
              padding: '9px 0',
            }}
            value={inboxQuery}
            onChange={(e) => setInboxQuery(e.target.value)}
            placeholder="Search people or messages…"
          />
          {inboxQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setInboxQuery('')}
              style={{ background: 'none', border: 0, color: 'inherit', opacity: 0.65, cursor: 'pointer', alignSelf: 'center', padding: 4 }}
            >
              <NexoraIcon name="close" size={14} />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Filter conversations"
          style={{ display: 'flex', gap: 6, flexWrap: 'nowrap', overflowX: 'auto', marginTop: 10, paddingBottom: 2 }}
        >
          {(['all', 'direct', 'group', 'unread'] as const).map((tab) => {
            const activeTab = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab}
                style={{
                  minHeight: 30,
                  padding: '0 11px',
                  fontSize: 11,
                  fontWeight: activeTab ? 700 : 500,
                  borderRadius: 999,
                  textTransform: 'capitalize',
                  cursor: 'pointer',
                  flexShrink: 0,
                  border: `1px solid ${activeTab ? 'rgba(255,215,0,.55)' : 'rgba(255,255,255,.1)'}`,
                  background: activeTab ? 'rgba(255,215,0,.16)' : 'rgba(255,255,255,.03)',
                  color: activeTab ? '#ffd700' : 'var(--ink-300)',
                }}
                onClick={() => setFilter(tab)}
              >
                {tab === 'unread' && unreadCount > 0 ? `Unread (${unreadCount})` : tab}
              </button>
            );
          })}
        </div>

        <div className="msg-list-scroll nx-stagger">
          {filteredConversations.length === 0 ? (
            <div style={{ padding: '24px 12px', textAlign: 'center' }}>
              <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                {conversations.length === 0
                  ? 'No conversations yet. Open a friend’s profile to start chatting.'
                  : 'No conversations match this filter.'}
              </p>
            </div>
          ) : (
            filteredConversations.map((conversation) => {
              const label = conversation.title || conversation.otherName || 'Conversation';
              const isSelected = activeId === conversation.id;
              const isMuted = Boolean(
                conversation.mutedUntil && new Date(conversation.mutedUntil).getTime() > Date.now(),
              );
              const hasDraft = Boolean(draftMap[conversation.id] && !isSelected);
              return (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => selectConversation(conversation.id)}
                  className={`msg-conv-row${isSelected ? ' is-active' : ''}`}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: '50%',
                      flexShrink: 0,
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 13,
                      fontWeight: 700,
                      background:
                        conversation.conversation_type === 'group'
                          ? 'linear-gradient(135deg, rgba(139,92,246,.32), rgba(168,85,247,.16))'
                          : 'linear-gradient(135deg, rgba(255,215,0,.28), rgba(245,158,11,.14))',
                      color: conversation.conversation_type === 'group' ? '#e9d5ff' : '#fde047',
                      border: '1px solid rgba(255,255,255,.12)',
                    }}
                  >
                    {initialsOf(label)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong
                        style={{
                          fontSize: 14,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {label}
                      </strong>
                      <span className="subtle" style={{ fontSize: 10, flexShrink: 0, color: conversation.unread ? '#ffd700' : undefined }}>
                        {formatRelativeTime(conversation.updated_at)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                      <span
                        className="subtle"
                        style={{
                          fontSize: 12,
                          flex: 1,
                          minWidth: 0,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          color: conversation.unread ? 'var(--ink-100)' : undefined,
                          fontWeight: conversation.unread ? 600 : 400,
                        }}
                      >
                        {conversation.lastMessagePreview
                          ? `${conversation.lastMessageMine ? 'You: ' : ''}${conversation.lastMessagePreview}`
                          : conversation.conversation_type === 'group'
                            ? 'Group chat'
                            : conversation.otherUsername
                              ? `@${conversation.otherUsername}`
                              : 'Direct message'}
                      </span>
                      {hasDraft && (
                        <span
                          aria-label="Unsent draft"
                          style={{
                            padding: '1px 6px',
                            borderRadius: 999,
                            fontSize: 9,
                            fontWeight: 700,
                            letterSpacing: '0.04em',
                            textTransform: 'uppercase',
                            color: '#f5b942',
                            background: 'rgba(245,185,66,.14)',
                            border: '1px solid rgba(245,185,66,.35)',
                            flexShrink: 0,
                          }}
                        >
                          Draft
                        </span>
                      )}
                      {isMuted && (
                        <span title="Muted" aria-label="Muted" style={{ opacity: 0.55, display: 'inline-flex' }}>
                          <NexoraIcon name="bell" size={12} />
                        </span>
                      )}
                      {conversation.unread && (
                        <span
                          aria-label="Unread messages"
                          style={{
                            width: 9,
                            height: 9,
                            borderRadius: '50%',
                            background: '#ffd700',
                            boxShadow: '0 0 10px rgba(255,215,0,.7)',
                            flexShrink: 0,
                          }}
                        />
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {requests.length > 0 && (
          <div style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,.08)' }}>
            <h3 style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#ffd700', margin: '0 0 8px' }}>
              Requests ({requests.length})
            </h3>
            <div style={{ display: 'grid', gap: 8, maxHeight: 150, overflowY: 'auto' }}>
              {requests.map((request) => (
                <div key={request.id} style={{ padding: 10, borderRadius: 12, background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.08)' }}>
                  <p style={{ fontSize: 12, margin: '0 0 8px' }}>
                    <strong>{request.senderName ?? 'Member'}:</strong> {request.initial_message}
                  </p>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      className="btn btn-primary"
                      style={{ minHeight: 30, padding: '0 10px', fontSize: 11, flex: 1 }}
                      onClick={() => void respond(request.id, 'accept')}
                      disabled={requestBusy === request.id}
                    >
                      Accept
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ minHeight: 30, padding: '0 10px', fontSize: 11, flex: 1 }}
                      onClick={() => void respond(request.id, 'decline')}
                      disabled={requestBusy === request.id}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link href="/friends" className="subtle" style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <NexoraIcon name="users" size={14} /> Find people
          </Link>
          <span className="subtle" style={{ fontSize: 11 }}>{conversations.length} chats</span>
        </div>
      </aside>

      <div className="msg-stage">
        {active ? (
          <ChatPanel
            key={active.id}
            conversationId={active.id}
            userId={userId}
            title={active.title || active.otherName || 'Conversation'}
            otherUsername={active.otherUsername}
            initialMutedUntil={active.mutedUntil ?? null}
            showOnlineStatus={showOnlineStatus}
            showReadReceipts={showReadReceipts}
            onBack={() => selectConversation('')}
            onConversationChange={(id) => {
              if (!id) {
                const remaining = conversations.filter((item) => item.id !== active.id);
                setConversations(remaining);
                selectConversation(remaining[0]?.id ?? '');
              }
            }}
            onLatestMessage={handleLatestMessage}
            onMuteChange={handleMuteChange}
          />
        ) : (
          <div className="msg-panel" style={{ alignItems: 'center', justifyContent: 'center', padding: 28, textAlign: 'center' }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                display: 'grid',
                placeItems: 'center',
                background: 'linear-gradient(135deg, rgba(255,215,0,.18), rgba(139,92,246,.2))',
                border: '1px solid rgba(255,215,0,.32)',
                color: '#ffd700',
                marginBottom: 14,
              }}
            >
              <NexoraIcon name="message" size={28} />
            </div>
            <h3 className="display" style={{ margin: '0 0 6px', fontSize: 22 }}>Your private lounge.</h3>
            <p className="muted" style={{ maxWidth: 340, margin: '0 0 18px', fontSize: 14 }}>
              Select a conversation on the left, message a friend, or spin up a private group.
            </p>
            <Link href="/friends" className="btn btn-primary">Find friends</Link>
          </div>
        )}
        {error && <ErrorNotice message={error} onRetry={() => router.refresh()} />}
      </div>
    </div>
  );
}
