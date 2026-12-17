'use client';

import { useEffect, useState } from 'react';

const DAILY_STORAGE_KEY = 'nexora-daily-pulse-sent';
const DISMISS_KEY = 'nexora-daily-pulse-dismissed';

type DigestResponse = {
  day: string;
  tag: string;
  title: string;
  body: string;
  url: string;
};

async function showSystemNotification(payload: DigestResponse) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    const registration = await navigator.serviceWorker?.getRegistration('/');
    if (registration && 'showNotification' in registration) {
      await registration.showNotification(payload.title, {
        body: payload.body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: payload.tag,
        data: { url: payload.url },
      });
      return;
    }
  } catch {
    // Fall back to direct browser Notification API below
  }

  try {
    const note = new Notification(payload.title, {
      body: payload.body,
      icon: '/icon-192.png',
      tag: payload.tag,
    });
    note.onclick = () => {
      window.focus();
      if (payload.url && payload.url.startsWith('/')) {
        window.location.href = payload.url;
      }
      note.close();
    };
  } catch {
    // Ignore unsupported notification environments
  }
}

export function DailyPulseNotifier({ signedIn }: { signedIn: boolean }) {
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Register live-only Service Worker (notifications only, zero stale offline caching)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
    }

    if (!signedIn || !('Notification' in window)) return;

    const permission = Notification.permission;
    const dismissed = window.localStorage.getItem(DISMISS_KEY) === '1';

    if (permission === 'default' && !dismissed) {
      setShowPrompt(true);
      return;
    }

    if (permission !== 'granted') return;

    const today = new Date().toISOString().slice(0, 10);
    if (window.localStorage.getItem(DAILY_STORAGE_KEY) === today) return;

    const controller = new AbortController();
    fetch('/api/notifications/daily-digest', {
      cache: 'no-store',
      credentials: 'same-origin',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<DigestResponse>) : null))
      .then(async (digest) => {
        if (!digest?.day || controller.signal.aborted) return;
        window.localStorage.setItem(DAILY_STORAGE_KEY, digest.day);
        await showSystemNotification(digest);
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, [signedIn]);

  async function enableNotifications() {
    try {
      const result = await Notification.requestPermission();
      setShowPrompt(false);
      if (result === 'granted') {
        const res = await fetch('/api/notifications/daily-digest', {
          cache: 'no-store',
          credentials: 'same-origin',
        });
        if (res.ok) {
          const digest = (await res.json()) as DigestResponse;
          window.localStorage.setItem(DAILY_STORAGE_KEY, digest.day);
          await showSystemNotification(digest);
        }
      } else {
        window.localStorage.setItem(DISMISS_KEY, '1');
      }
    } catch {
      setShowPrompt(false);
    }
  }

  function dismiss() {
    setShowPrompt(false);
    window.localStorage.setItem(DISMISS_KEY, '1');
  }

  if (!showPrompt) return null;

  return (
    <aside
      role="region"
      aria-label="Daily notifications"
      style={{
        position: 'fixed',
        left: '1rem',
        right: '1rem',
        bottom: '5.25rem',
        maxWidth: '420px',
        marginInline: 'auto',
        zIndex: 60,
        padding: '0.9rem 1rem',
        borderRadius: '16px',
        background: 'rgba(19, 9, 31, 0.96)',
        border: '1px solid rgba(250, 204, 21, 0.35)',
        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.5)',
        display: 'grid',
        gap: '0.6rem',
      }}
    >
      <div>
        <strong style={{ display: 'block', fontSize: '0.9rem', color: '#facc15' }}>
          Turn on Daily Pulse notifications
        </strong>
        <span style={{ fontSize: '0.8rem', color: 'var(--ink-300)' }}>
          Get one smart daily alert for new quizzes, pending challenges, and friend requests.
        </span>
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary" style={{ padding: '0.35rem 0.85rem', fontSize: '0.8rem' }} onClick={() => void enableNotifications()}>
          Enable alerts
        </button>
        <button type="button" className="btn btn-ghost" style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }} onClick={dismiss}>
          Not now
        </button>
      </div>
    </aside>
  );
}
