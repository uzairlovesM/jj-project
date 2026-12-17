'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

const BLOCKED_PREFIXES = [
  '/login',
  '/onboarding',
  '/messages',
  '/friends',
  '/settings',
  '/notifications',
  '/profile',
  '/campaigns',
  '/auth',
  '/arena/ludo',
  '/arena/chess',
  '/arena/connect-4',
];

const FIRST_SEEN_KEY = 'nexora-ad-first-seen';
const LAST_LOAD_KEY = 'nexora-ad-last-load';
const GRACE_PERIOD_MS = 60_000; // 60s grace period for new visitors
const COOLDOWN_MS = 180_000; // Balanced: max once per 3 minutes

const ZONES = [
  { id: '12514949', src: 'https://n6wxm.com/vignette.min.js', label: 'vignette' },
  { id: '12514954', src: 'https://nap5k.com/tag.min.js', label: 'ipp' },
] as const;

export function MonetagAds({ nonce }: { nonce?: string }) {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!pathname) return;

    // Never show ads on auth, chat, profile, active quiz, or active multiplayer board pages
    if (BLOCKED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
      return;
    }

    const now = Date.now();
    let firstSeen = now;
    try {
      const storedFirst = Number(window.sessionStorage.getItem(FIRST_SEEN_KEY) || '0');
      if (storedFirst > 0) {
        firstSeen = storedFirst;
      } else {
        window.sessionStorage.setItem(FIRST_SEEN_KEY, String(now));
      }
    } catch {
      // ignore storage errors
    }

    const elapsedSinceFirst = now - firstSeen;
    const waitGrace = Math.max(0, GRACE_PERIOD_MS - elapsedSinceFirst);

    const timer = window.setTimeout(() => {
      try {
        const lastLoad = Number(window.localStorage.getItem(LAST_LOAD_KEY) || '0');
        if (lastLoad > 0 && Date.now() - lastLoad < COOLDOWN_MS) {
          return;
        }
        window.localStorage.setItem(LAST_LOAD_KEY, String(Date.now()));
      } catch {
        // continue if storage unavailable
      }

      const target = document.head || document.documentElement || document.body;
      if (!target) return;

      for (const zone of ZONES) {
        // Prevent duplicate injection of the same Monetag zone (per Monetag docs)
        if (document.querySelector(`script[data-zone="${zone.id}"]`)) continue;
        try {
          const script = document.createElement('script');
          script.async = true;
          script.dataset.zone = zone.id;
          script.dataset.nexoraAd = zone.label;
          if (nonce) script.nonce = nonce;
          script.src = zone.src;
          target.appendChild(script);
        } catch {
          // Non-fatal if blocked by ad blocker or strict browser policy
        }
      }
    }, waitGrace);

    return () => window.clearTimeout(timer);
  }, [pathname, nonce]);

  return null;
}
