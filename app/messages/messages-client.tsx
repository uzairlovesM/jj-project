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
      : initialConversations[0]?.id ?? '',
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
    <div className="messages-grid">
      <aside className="panel panel-pad" style={{ alignSelf: 'start' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 className="display" style={{ fontSize: 27, margin: 0 }}>Inbox</h2>
            {unreadCount > 0 && (
              <span
                className="tag"
                aria-label={`${unreadCount} unread conversations`}
                style={{ background: 'rgba(255,215,0,.18)', borderColor: 'rgba(255,215,0,.5)', color: '#ffd700' }}
              >
                {unreadCount}
              </span>
            )}
          </div>
          <button
            className="btn btn-secondary"
            type="button"
            style={{ minHeight: 36, padding: '0 10px' }}
            onClick={() => setShowGroup((v) => !v)}
          >
            {showGroup ? 'Close' : '+ Group'}
          </button>
        </div>

        {showGroup && (
          <form onSubmit={createGroup} style={{ marginTop: 15, padding: 12, borderRadius: 12, border: '1px solid var(--color-border)', background: 'rgba(255,255,255,.025)' }}>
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
              <div style={{ maxHeight: 170, overflowY: 'auto', display: 'grid', gap: 8 }}>
                {peopleLoading ? (
                  <p className="muted" role="status">Loading your friends…</p>
                ) : filteredPeople.length === 0 ? (
                  <p className="muted" style={{ fontSize: 12 }}>No matching friends available.</p>
                ) : (
                  filteredPeople.map((person) => (
                    <label key={person.id} style={{ display: 'flex', gap: 8, fontSize: 13, alignItems: 'center' }}>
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
              style={{ width: '100%' }}
              disabled={busy || peopleLoading || selected.length < 2}
            >
              {busy ? 'Creating…' : 'Create group'}
            </button>
          </form>
        )}

        <div style={{ marginTop: 14 }}>
          <label htmlFor="inbox-search" className="sr-only">Search conversations</label>
          <input
            id="inbox-search"
            className="input"
            style={{ width: '100%' }}
            value={inboxQuery}
            onChange={(e) => setInboxQuery(e.target.value)}
            placeholder="Search people or messages…"
          />
        </div>

        <div
          role="tablist"
          aria-label="Filter conversations"
          style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}
        >
          {(['all', 'direct', 'group', 'unread'] as const).map((tab) => {
            const activeTab = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab}
                className={activeTab ? 'btn btn-primary' : 'btn btn-ghost'}
                style={{ minHeight: 28, padding: '0 10px', fontSize: 11, textTransform: 'capitalize' }}
                onClick={() => setFilter(tab)}
              >
                {tab === 'unread' && unreadCount > 0 ? `Unread (${unreadCount})` : tab}
              </button>
            );
          })}
        </div>

        <div className="campaign-list" style={{ marginTop: 14, maxHeight: 460, overflowY: 'auto' }}>
          {filteredConversations.length === 0 ? (
            <p className="muted" style={{ fontSize: 13 }}>
              {conversations.length === 0
                ? 'No conversations yet. Open a profile and send a message to start one.'
                : 'No conversations match this filter.'}
            </p>
          ) : (
            filteredConversations.map((conversation) => {
              const label = conversation.title || conversation.otherName || 'Conversation';
              const isSelected = activeId === conversation.id;
              const isMuted = Boolean(
                conversation.mutedUntil && new Date(conversation.mutedUntil).getTime() > Date.now(),
              );
              return (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => selectConversation(conversation.id)}
                  style={{
                    textAlign: 'left',
                    width: '100%',
                    padding: 11,
                    borderRadius: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    border: `1px solid ${isSelected ? 'rgba(255,215,0,.48)' : 'var(--color-border)'}`,
                    background: isSelected ? 'rgba(255,215,0,.08)' : 'rgba(255,255,255,.02)',
                    cursor: 'pointer',
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '50%',
                      flexShrink: 0,
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 13,
                      fontWeight: 700,
                      background: conversation.conversation_type === 'group' ? 'rgba(139,92,246,.22)' : 'rgba(255,215,0,.15)',
                      color: conversation.conversation_type === 'group' ? '#c4b5fd' : '#ffd700',
                      border: '1px solid rgba(255,255,255,.08)',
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
                      <span className="subtle" style={{ fontSize: 10, flexShrink: 0 }}>
                        {formatRelativeTime(conversation.updated_at)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <span
                        className="subtle"
                        style={{
                          fontSize: 11,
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
                      {isMuted && (
                        <span title="Muted" aria-label="Muted" style={{ opacity: 0.65, display: 'inline-flex' }}>
                          <NexoraIcon name="bell" size={12} />
                        </span>
                      )}
                      {conversation.unread && (
                        <span
                          aria-label="Unread messages"
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: '#ffd700',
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
          <div style={{ marginTop: 22 }}>
            <h3 style={{ fontSize: 14, marginBottom: 4 }}>Message requests ({requests.length})</h3>
            {requests.map((request) => (
              <div key={request.id} style={{ padding: '12px 0', borderTop: '1px solid var(--color-border)' }}>
                <p style={{ fontSize: 12, margin: '0 0 9px' }}>
                  <strong>{request.senderName ?? 'A member'}:</strong> {request.initial_message}
                </p>
                <div style={{ display: 'flex', gap: 7 }}>
                  <button
                    className="btn btn-primary"
                    style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }}
                    onClick={() => void respond(request.id, 'accept')}
                    disabled={requestBusy === request.id}
                  >
                    Accept
                  </button>
                  <button
                    className="btn btn-secondary"
                    style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }}
                    onClick={() => void respond(request.id, 'decline')}
                    disabled={requestBusy === request.id}
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ marginTop: 18 }}>
          <Link href="/friends" className="subtle" style={{ fontSize: 12 }}>
            Find more people →
          </Link>
        </div>
      </aside>

      <div>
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
          <div className="empty-state">
            <h3>Your conversations live here.</h3>
            <p>Message an accepted friend, respond to a request, or create a private group.</p>
            <Link href="/friends" className="btn btn-primary">Find friends</Link>
          </div>
        )}
        {error && <ErrorNotice message={error} onRetry={() => router.refresh()} />}
      </div>
    </div>
  );
}
