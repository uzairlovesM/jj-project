'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { NexoraIcon } from '@/components/ui/nexora-icon';

type Notification = {
  id: string;
  actor: { display_name: string; username: string } | null;
  notification_type: string;
  entity_id: string | null;
  created_at: string;
  read_at: string | null;
};

export function NotificationsClient() {
  const [items, setItems] = useState<Notification[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/notifications', { signal });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.notifications)) throw new Error(data.error || 'Could not load notifications.');
      setItems(data.notifications);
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
      setItems(current => current.map(item => (item.id === id ? { ...item, read_at: new Date().toISOString() } : item)));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Notification could not be updated. Check your connection and try again.');
    } finally {
      setBusyId('');
    }
  }

  async function markAllRead() {
    if (busyId) return;
    const unread = items.filter(item => !item.read_at);
    if (!unread.length) return;
    setBusyId('all');
    setError('');
    try {
      for (const item of unread) {
        const response = await fetch('/api/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: item.id }),
        });
        if (!response.ok) {
          const payload = await response.json();
          throw new Error(payload.error || 'Some notifications could not be marked read.');
        }
      }
      const now = new Date().toISOString();
      setItems(current => current.map(item => (item.read_at ? item : { ...item, read_at: now })));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update all notifications.');
    } finally {
      setBusyId('');
    }
  }

  function message(item: Notification) {
    const name = item.actor?.display_name ?? 'Someone';
    if (item.notification_type === 'friend_request') return `${name} sent you a friend request.`;
    if (item.notification_type === 'message_request') return `${name} sent you a message request.`;
    return `${name} interacted with your Nexora account.`;
  }

  function destination(item: Notification) {
    if (item.notification_type === 'friend_request') return { href: '/friends', label: 'Review request' };
    if (item.notification_type === 'message_request') return { href: '/messages', label: 'Open inbox' };
    if (item.actor?.username) return { href: `/profile/${item.actor.username}`, label: 'View profile' };
    return null;
  }

  const unreadCount = useMemo(() => items.filter(item => !item.read_at).length, [items]);
  const visibleItems = useMemo(
    () => (filter === 'unread' ? items.filter(item => !item.read_at) : items),
    [items, filter]
  );

  if (loading) return <p className="muted" role="status">Loading notifications…</p>;

  return (
    <div className="notifications-stack">
      {items.length > 0 && (
        <div className="notifications-toolbar">
          <div className="community-category-pills" role="group" aria-label="Filter notifications">
            <button
              type="button"
              className={`community-pill${filter === 'all' ? ' is-active' : ''}`}
              onClick={() => setFilter('all')}
              aria-pressed={filter === 'all'}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              className={`community-pill${filter === 'unread' ? ' is-active' : ''}`}
              onClick={() => setFilter('unread')}
              aria-pressed={filter === 'unread'}
            >
              Unread ({unreadCount})
            </button>
          </div>
          {unreadCount > 0 && (
            <button type="button" className="btn btn-secondary" disabled={Boolean(busyId)} onClick={markAllRead}>
              {busyId === 'all' ? 'Updating…' : 'Mark all read'}
            </button>
          )}
        </div>
      )}

      <div className="campaign-list">
        {visibleItems.length === 0 ? (
          <div className="empty-state">
            <h3>{filter === 'unread' ? 'No unread notifications.' : 'You’re all caught up.'}</h3>
            <p>New friend requests and message requests will appear here.</p>
            <Link href="/friends" className="btn btn-primary">Find people</Link>
          </div>
        ) : (
          visibleItems.map(item => {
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
                    <button className="btn btn-primary" disabled={Boolean(busyId)} onClick={() => markRead(item.id)}>
                      {busyId === item.id ? 'Saving…' : 'Mark read'}
                    </button>
                  )}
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
