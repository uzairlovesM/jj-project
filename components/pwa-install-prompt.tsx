'use client';

import { useEffect, useState } from 'react';

const DISMISS_KEY = 'nexora-pwa-install-dismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.localStorage.getItem(DISMISS_KEY) === '1') return;

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    // 2026 WebKit guidance: combine navigator.standalone presence with maxTouchPoints > 0
    // so macOS Safari is not misidentified as iOS/iPadOS.
    const isIosTouch =
      'standalone' in window.navigator &&
      window.navigator.maxTouchPoints > 0 &&
      /iPad|iPhone|iPod|Macintosh/i.test(window.navigator.userAgent);
    if (isIosTouch) {
      setShowIosHint(true);
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setHidden(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function installNow() {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setHidden(true);
      }
      setDeferredPrompt(null);
    } catch {
      setDeferredPrompt(null);
    }
  }

  function dismiss() {
    setHidden(true);
    setDeferredPrompt(null);
    setShowIosHint(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }

  if (hidden || (!deferredPrompt && !showIosHint)) return null;

  return (
    <aside
      role="region"
      aria-label="Install Nexora app"
      style={{
        position: 'fixed',
        left: '1rem',
        right: '1rem',
        bottom: '5.25rem',
        maxWidth: '420px',
        marginInline: 'auto',
        zIndex: 55,
        padding: '0.85rem 1rem',
        borderRadius: '16px',
        background: 'rgba(19, 9, 31, 0.96)',
        border: '1px solid rgba(192, 132, 252, 0.42)',
        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.52)',
        display: 'grid',
        gap: '0.55rem',
      }}
    >
      <div>
        <strong style={{ display: 'block', fontSize: '0.9rem', color: '#facc15' }}>
          Install Nexora App
        </strong>
        <span style={{ fontSize: '0.8rem', color: 'var(--ink-300)' }}>
          {deferredPrompt
            ? 'Launch Ludo Royal, Pro Chess & quizzes straight from your home screen with live push alerts.'
            : 'On iPhone/iPad: tap Share (⎋) then “Add to Home Screen” to unlock full-screen play, live alerts & icon badges.'}
        </span>
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {deferredPrompt && (
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '0.35rem 0.85rem', fontSize: '0.8rem' }}
            onClick={() => void installNow()}
          >
            Install app
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost"
          style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
          onClick={dismiss}
        >
          Not now
        </button>
      </div>
    </aside>
  );
}
