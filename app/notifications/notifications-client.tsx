'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { NexoraIcon } from '@/components/ui/nexora-icon';

type NotificationItem = {
  id: string;
  actor: { display_name: string; username: string } | null;
  notification_type: string;
  entity_id: string | null;
  created_at: string;
  read_at: string | null;
};

type CategoryFilter = 'all' | 'unread' | 'challenges' | 'friends' | 'system';

function getCategory(type: string): 'challenges' | 'friends' | 'system' {
  if (/campaign|quiz|attempt|result|challenge/i.test(type)) return 'challenges';
  if (/friend|message|follow|circle/i.test(type)) return 'friends';
  return 'system';
}

function broadcastUnreadCount(list: NotificationItem[]) {
  if (typeof window === 'undefined') return;
  const unreadCount = list.filter((item) => !item.read_at).length;
  window.dispatchEvent(new CustomEvent('nexora:notifications-updated', { detail: { unreadCount } }));
}

export function NotificationsClient() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/notifications', { signal, cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.notifications)) throw new Error(data.error || 'Could not load notifications.');
      setItems(data.notifications);
      broadcastUnreadCount(data.notifications);
    } catch (caught) {
      if (caught instanceof Error && caught.name === 'AbortError') return;
      setError(caught instanceof Error ? caught.message : 'Notifications could not be loaded. Check your connection and retry.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function markRead(id: string) {
    if (busyId) return;
    setBusyId(id);
    setError('');
    try {
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Notification could not be updated.');
      setItems((current) => {
        const next = current.map((item) => (item.id === id ? { ...item, read_at: new Date().toISOString() } : item));
        broadcastUnreadCount(next);
        return next;
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Notification could not be updated. Check your connection and try again.');
    } finally {
      setBusyId('');
    }
  }

  async function markAllRead() {
    if (busyId) return;
    if (!items.some((item) => !item.read_at)) return;
    setBusyId('all');
    setError('');
    try {
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'all' }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Some notifications could not be marked read.');
      const now = new Date().toISOString();
      setItems((current) => {
        const next = current.map((item) => (item.read_at ? item : { ...item, read_at: now }));
        broadcastUnreadCount(next);
        return next;
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update all notifications.');
    } finally {
      setBusyId('');
    }
  }

  async function removeNotification(id: string) {
    if (busyId) return;
    setBusyId(`del:${id}`);
    setError('');
    try {
      const response = await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        cache: 'no-store',
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Notification could not be deleted.');
      setItems((current) => {
        const next = current.filter((item) => item.id !== id);
        broadcastUnreadCount(next);
        return next;
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Notification could not be deleted.');
    } finally {
      setBusyId('');
    }
  }

  function message(item: NotificationItem) {
    const name = item.actor?.display_name ?? 'Someone';
    if (item.notification_type === 'friend_request') return `${name} sent you a friend request.`;
    if (item.notification_type === 'friend_added') return `${name} added you as a friend (Public profile).`;
    if (item.notification_type === 'friend_accepted') return `${name} accepted your friend request!`;
    if (item.notification_type === 'message_request') return `${name} sent you a message request.`;
    if (getCategory(item.notification_type) === 'challenges') return `${name} updated a quiz challenge or result.`;
    return `${name} interacted with your Nexora account.`;
  }

  function destination(item: NotificationItem) {
    if (item.notification_type === 'friend_request') return { href: '/friends', label: 'Review request' };
    if (item.notification_type === 'friend_added' || item.notification_type === 'friend_accepted') return { href: '/friends', label: 'View circle' };
    if (item.notification_type === 'message_request') return { href: '/messages', label: 'Open inbox' };
    if (getCategory(item.notification_type) === 'challenges' && item.entity_id) {
      return { href: `/campaigns/${item.entity_id}`, label: 'Open challenge' };
    }
    if (item.actor?.username) return { href: `/profile/${item.actor.username}`, label: 'View profile' };
    return null;
  }

  const counts = useMemo(() => {
    let unread = 0;
    let challenges = 0;
    let friends = 0;
    let system = 0;
    for (const item of items) {
      if (!item.read_at) unread += 1;
      const cat = getCategory(item.notification_type);
      if (cat === 'challenges') challenges += 1;
      else if (cat === 'friends') friends += 1;
      else system += 1;
    }
    return { all: items.length, unread, challenges, friends, system };
  }, [items]);

  const visibleItems = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'unread') return items.filter((item) => !item.read_at);
    return items.filter((item) => getCategory(item.notification_type) === filter);
  }, [items, filter]);

  if (loading) return <p className="muted" role="status">Loading notifications…</p>;

  const filterButtons: { id: CategoryFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'unread', label: 'Unread', count: counts.unread },
    { id: 'challenges', label: 'Challenges', count: counts.challenges },
    { id: 'friends', label: 'Friends', count: counts.friends },
    { id: 'system', label: 'System', count: counts.system },
  ];

  return (
    <div className="notifications-stack">
      {items.length > 0 && (
        <div className="notifications-toolbar">
          <div className="community-category-pills" role="group" aria-label="Filter notifications">
            {filterButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                className={`community-pill${filter === btn.id ? ' is-active' : ''}`}
                onClick={() => setFilter(btn.id)}
                aria-pressed={filter === btn.id}
              >
                {btn.label} ({btn.count})
              </button>
            ))}
          </div>
          {counts.unread > 0 && (
            <button type="button" className="btn btn-secondary" disabled={Boolean(busyId)} onClick={() => void markAllRead()}>
              {busyId === 'all' ? 'Updating…' : 'Mark all read'}
            </button>
          )}
        </div>
      )}

      <div className="campaign-list">
        {visibleItems.length === 0 ? (
          <div className="empty-state">
            <h3>{filter === 'unread' ? 'No unread notifications.' : `No ${filter === 'all' ? '' : `${filter} `}notifications yet.`}</h3>
            <p>New friend requests, challenges, and account updates will appear here.</p>
            <Link href="/friends" className="btn btn-primary">Find people</Link>
          </div>
        ) : (
          visibleItems.map((item) => {
            const target = destination(item);
            return (
              <article className={`campaign-row${!item.read_at ? ' is-unread' : ''}`} key={item.id}>
                <div>
                  <h3 style={{ fontSize: 15 }}>{message(item)}</h3>
                  <div className="campaign-meta">
                    <span>{new Date(item.created_at).toLocaleString()}</span>
                    {!item.read_at && <span className="tag">New</span>}
                  </div>
                </div>
                <div className="notification-row-actions">
                  {target && (
                    <Link href={target.href} className="btn btn-secondary">
                      {target.label} <NexoraIcon name="arrow-up-right" size={14} />
                    </Link>
                  )}
                  {!item.read_at && (
                    <button className="btn btn-primary" disabled={Boolean(busyId)} onClick={() => void markRead(item.id)}>
                      {busyId === item.id ? 'Saving…' : 'Mark read'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={Boolean(busyId)}
                    onClick={() => void removeNotification(item.id)}
                    aria-label="Delete notification"
                  >
                    {busyId === `del:${item.id}` ? 'Removing…' : 'Delete'}
                  </button>
                </div>
              </article>
            );
          })
        )}
        {error && (
          <div className="error-notice" role="alert">
            <span className="error-notice-icon" aria-hidden="true">!</span>
            <p>{error}</p>
            <button type="button" className="error-retry" onClick={() => void load()}>Retry</button>
          </div>
        )}
      </div>
    </div>
  );
}
