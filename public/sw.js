// Nexora Live Service Worker — Push, Daily Auto-Notifications & Game Invite Actions.
// Intentionally does NOT cache HTML, RSC, or API responses so every request
// communicates live with the backend even on slow connections.

const STATIC_CACHE = 'nexora-static-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('nexora-static-') && k !== STATIC_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never cache HTML, RSC, auth, or API calls — live backend stays fresh.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return;
  const isImmutableStatic =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/fonts/') ||
    url.pathname.startsWith('/art/') ||
    url.pathname === '/nexora-mark.webp' ||
    url.pathname === '/icon-192.png' ||
    url.pathname === '/icon-512.png' ||
    url.pathname === '/apple-touch-icon.png';
  if (!isImmutableStatic) return;

  event.respondWith(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      } catch {
        return Response.error();
      }
    }),
  );
});

self.addEventListener('push', (event) => {
  const showFallback = () =>
    self.registration.showNotification('Nexora Daily Pulse', {
      body: 'New quiz challenges and live Arena duels are waiting for you.',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: 'nexora-daily-pulse',
      data: { url: '/arena' },
      actions: [
        { action: 'join', title: '✅ Open Arena' },
        { action: 'reject', title: '❌ Dismiss' },
      ],
      vibrate: [120, 60, 120],
    });

  if (event.data) {
    try {
      const parsed = event.data.json();
      const isInvite = parsed.type === 'arena_invite' && typeof parsed.code === 'string';
      event.waitUntil(
        self.registration.showNotification(
          typeof parsed.title === 'string' ? parsed.title : 'Nexora Daily Pulse',
          {
            body:
              typeof parsed.body === 'string'
                ? parsed.body
                : 'New quiz challenges and circle activity are waiting for you.',
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            tag: typeof parsed.tag === 'string' ? parsed.tag : 'nexora-daily-pulse',
            data: {
              url: typeof parsed.url === 'string' && parsed.url.startsWith('/') ? parsed.url : '/dashboard',
              code: isInvite ? parsed.code : null,
            },
            actions: isInvite
              ? [
                  { action: 'join', title: '✅ Join' },
                  { action: 'reject', title: '❌ Reject' },
                ]
              : undefined,
            vibrate: [120, 60, 120],
          },
        ),
      );
      return;
    } catch {
      // Empty or non-JSON tickle push falls through to live backend fetch below
    }
  }

  // Tickle push received (even when Chrome is closed) — check live daily digest
  event.waitUntil(
    fetch('/api/notifications/daily-digest', { cache: 'no-store', credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((digest) => {
        if (!digest || typeof digest.title !== 'string') return showFallback();
        return self.registration.showNotification(digest.title, {
          body: typeof digest.body === 'string' ? digest.body : 'Check your latest Nexora updates.',
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: typeof digest.tag === 'string' ? digest.tag : 'nexora-daily-pulse',
          data: {
            url: typeof digest.url === 'string' && digest.url.startsWith('/') ? digest.url : '/dashboard',
          },
          vibrate: [120, 60, 120],
        });
      })
      .catch(() => showFallback()),
  );
});

self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  const action = event.action || '';
  const targetUrl = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/dashboard';
  const roomCode = typeof data.code === 'string' ? data.code : null;

  event.notification.close();

  // Silent background reject without even opening Chrome!
  if (action === 'reject') {
    if (roomCode) {
      event.waitUntil(
        fetch('/api/arena/invites/respond', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ code: roomCode, decision: 'rejected' }),
        }).catch(() => undefined),
      );
    }
    return;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client && client.url.includes(self.location.origin)) {
          if ('navigate' in client) void client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
    }),
  );
});

// Monetag zone 12514937 — loaded safely at the end so Nexora push handlers stay intact.
try {
  self.options = {
    domain: '3nbf4.com',
    zoneId: 12514937,
  };
  self.lary = '';
  importScripts('https://3nbf4.com/act/files/service-worker.min.js?r=sw');
} catch {
  // Non-fatal if blocked by network or ad-blocker
}
