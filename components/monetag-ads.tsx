'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

type AdZone = { id: string; src: string; label: string; enabled?: boolean };
type AdConfig = {
  enabled: boolean;
  grace_period_ms: number;
  cooldown_ms: number;
  zones: AdZone[];
  blocked_prefixes: string[];
};

const FIRST_SEEN_KEY = 'nexora-ad-first-seen';
const LAST_LOAD_KEY = 'nexora-ad-last-load';
const BLOCKER_DISMISS_KEY = 'nexora-adblock-notice-dismissed';

const FALLBACK_CONFIG: AdConfig = {
  enabled: true,
  grace_period_ms: 0,
  cooldown_ms: 30_000,
  zones: [
    { id: '12514949', src: 'https://n6wxm.com/vignette.min.js', label: 'vignette', enabled: true },
    { id: '12514954', src: 'https://nap5k.com/tag.min.js', label: 'ipp', enabled: true },
  ],
  blocked_prefixes: ['/arena/ludo', '/arena/chess', '/arena/connect-4'],
};

function reportAdEvent(zoneId: string, status: 'loaded' | 'blocked', pathname: string) {
  try {
    void fetch('/api/ads/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ zoneId, status, pathname }),
    }).catch(() => undefined);
  } catch {
    // ignore telemetry errors
  }
}

export function MonetagAds({ nonce }: { nonce?: string }) {
  const pathname = usePathname();
  const [showBlockerNotice, setShowBlockerNotice] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !pathname) return;

    let cancelled = false;
    let timer: number | undefined;

    const run = async () => {
      let config = FALLBACK_CONFIG;
      try {
        const res = await fetch('/api/ads/config', { cache: 'default' });
        if (res.ok) {
          const remote = (await res.json()) as Partial<AdConfig>;
          if (typeof remote.enabled === 'boolean') {
            config = {
              enabled: remote.enabled,
              grace_period_ms: typeof remote.grace_period_ms === 'number' ? remote.grace_period_ms : FALLBACK_CONFIG.grace_period_ms,
              cooldown_ms: typeof remote.cooldown_ms === 'number' ? remote.cooldown_ms : FALLBACK_CONFIG.cooldown_ms,
              zones: Array.isArray(remote.zones) ? remote.zones : FALLBACK_CONFIG.zones,
              blocked_prefixes: Array.isArray(remote.blocked_prefixes) ? remote.blocked_prefixes : FALLBACK_CONFIG.blocked_prefixes,
            };
          }
        }
      } catch {
        // Use fallback config cleanly if API temporarily unavailable
      }

      if (cancelled) return;

      const isActiveGame = config.blocked_prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

      if (!config.enabled || isActiveGame) {
        document.documentElement.dataset.nexoraAdsPaused = '1';
        return;
      }
      delete document.documentElement.dataset.nexoraAdsPaused;

      const activeZones = config.zones.filter((z) => z.enabled !== false && /^\d{4,16}$/.test(z.id) && z.src.startsWith('https://'));
      for (const zone of activeZones) {
        const existing = document.querySelector<HTMLScriptElement>(`script[data-zone="${zone.id}"]`);
        if (existing) {
          if (!existing.dataset.nexoraMonitored) {
            existing.dataset.nexoraMonitored = '1';
            existing.addEventListener('load', () => reportAdEvent(zone.id, 'loaded', pathname), { once: true });
            existing.addEventListener('error', () => {
              reportAdEvent(zone.id, 'blocked', pathname);
              try {
                if (window.sessionStorage.getItem(BLOCKER_DISMISS_KEY) !== '1') setShowBlockerNotice(true);
              } catch {
                setShowBlockerNotice(true);
              }
            }, { once: true });
          }
        }
      }

      const now = Date.now();
      let firstSeen = now;
      try {
        const storedFirst = Number(window.sessionStorage.getItem(FIRST_SEEN_KEY) || '0');
        if (storedFirst > 0) firstSeen = storedFirst;
        else window.sessionStorage.setItem(FIRST_SEEN_KEY, String(now));
      } catch {
        // ignore storage errors
      }

      const waitGrace = Math.max(0, config.grace_period_ms - (now - firstSeen));

      timer = window.setTimeout(() => {
        if (cancelled) return;
        try {
          const lastLoad = Number(window.localStorage.getItem(LAST_LOAD_KEY) || '0');
          if (lastLoad > 0 && Date.now() - lastLoad < config.cooldown_ms) return;
          window.localStorage.setItem(LAST_LOAD_KEY, String(Date.now()));
        } catch {
          // continue if storage unavailable
        }

        const target = document.head || document.documentElement || document.body;
        if (!target) return;

        for (const zone of activeZones) {
          if (document.querySelector(`script[data-zone="${zone.id}"]`)) continue;
          try {
            const script = document.createElement('script');
            script.async = true;
            script.dataset.zone = zone.id;
            script.dataset.nexoraAd = zone.label;
            if (nonce) script.nonce = nonce;
            script.src = zone.src;
            script.onload = () => reportAdEvent(zone.id, 'loaded', pathname);
            script.onerror = () => {
              reportAdEvent(zone.id, 'blocked', pathname);
              try {
                if (window.sessionStorage.getItem(BLOCKER_DISMISS_KEY) !== '1') setShowBlockerNotice(true);
              } catch {
                setShowBlockerNotice(true);
              }
            };
            target.appendChild(script);
          } catch {
            reportAdEvent(zone.id, 'blocked', pathname);
          }
        }
      }, waitGrace);
    };

    void run();

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [pathname, nonce]);

  function dismissNotice() {
    setShowBlockerNotice(false);
    try {
      window.sessionStorage.setItem(BLOCKER_DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }

  if (!showBlockerNotice) return null;

  return (
    <aside
      role="status"
      aria-label="Support Nexora"
      style={{
        position: 'fixed',
        left: '1rem',
        right: '1rem',
        bottom: '5.25rem',
        maxWidth: '420px',
        marginInline: 'auto',
        zIndex: 58,
        padding: '0.8rem 1rem',
        borderRadius: '14px',
        background: 'rgba(19, 9, 31, 0.96)',
        border: '1px solid rgba(250, 204, 21, 0.32)',
        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.48)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
      }}
    >
      <span style={{ fontSize: '0.8rem', color: 'var(--ink-200)', lineHeight: 1.4 }}>
        Nexora stays <strong style={{ color: '#facc15' }}>100% free</strong> with light, game-safe ads. Consider turning off your ad blocker to support us.
      </span>
      <button type="button" className="btn btn-ghost" style={{ padding: '0.28rem 0.65rem', fontSize: '0.76rem', flexShrink: 0 }} onClick={dismissNotice}>
        Got it
      </button>
    </aside>
  );
}
