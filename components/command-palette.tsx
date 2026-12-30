'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { NexoraIcon, type NexoraIconName } from '@/components/ui/nexora-icon';

type CommandItem = {
  id: string;
  label: string;
  hint: string;
  href: string;
  icon: NexoraIconName;
};

const COMMANDS: CommandItem[] = [
  { id: 'home', label: 'Home / Play Hub', hint: 'Overview', href: '/', icon: 'home' },
  { id: 'dashboard', label: 'Dashboard', hint: 'Your hub', href: '/dashboard', icon: 'grid' },
  { id: 'messages', label: 'Messages Inbox', hint: 'Chat & voice notes', href: '/messages', icon: 'message' },
  { id: 'arena', label: 'Live Arena Lobby', hint: 'Multiplayer rooms', href: '/arena', icon: 'trophy' },
  { id: 'daily', label: 'Daily Pulse Hub', hint: 'Streaks & UTC reset', href: '/daily', icon: 'calendar' },
  { id: 'leaderboard', label: 'Leaderboard Podium', hint: 'Top solvers', href: '/leaderboard', icon: 'crown' },
  { id: 'achievements', label: 'Achievements Vault', hint: '3D badges', href: '/achievements', icon: 'spark' },
  { id: 'status', label: 'System Status', hint: 'Live latency', href: '/status', icon: 'bolt' },
  { id: 'arcade', label: 'Pro Arcade (74+ Variants)', hint: 'Chess, Daily Puzzle & TV', href: '/arena/arcade', icon: 'crown' },
  { id: 'ludo', label: 'Ludo Royal', hint: '15×15 board & AI', href: '/arena/ludo', icon: 'spark' },
  { id: 'chess', label: 'Pro Chess Arena', hint: 'chess.js live duel', href: '/arena/chess', icon: 'swords' },
  { id: 'connect4', label: 'Connect 4 Duel', hint: '1v1 live', href: '/arena/connect-4', icon: 'bolt' },
  { id: 'word-race', label: 'Daily Word Race', hint: '5-letter challenge', href: '/arena/word-race', icon: 'target' },
  { id: 'memory-matrix', label: 'Memory Matrix', hint: '3×3 to 6×6 arcade', href: '/arena/memory-matrix', icon: 'layers' },
  { id: 'reflex-orb', label: 'Reflex Orb', hint: '30s reaction duel', href: '/arena/reflex-orb', icon: 'play' },
  { id: 'create', label: 'Create Campaign', hint: 'New quiz', href: '/campaigns/new', icon: 'plus' },
  { id: 'friends', label: 'Friends & Circle', hint: 'People', href: '/friends', icon: 'users' },
  { id: 'community', label: 'Explore Community', hint: 'Public quizzes', href: '/community', icon: 'compass' },
  { id: 'topics', label: 'Guides & Topics', hint: 'Library', href: '/topics', icon: 'library' },
  { id: 'faq', label: 'FAQ', hint: 'Answers', href: '/faq', icon: 'shield' },
  { id: 'settings', label: 'Settings', hint: 'Preferences', href: '/settings', icon: 'settings' },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelected(0);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMANDS;
    return COMMANDS.filter(
      (item) => item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q),
    );
  }, [query]);

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  if (!open) return null;

  return (
    <div
      className="nx-cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation command palette"
      onClick={() => setOpen(false)}
    >
      <div className="nx-cmd-panel msg-sheet-in" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 16px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <NexoraIcon name="search" size={18} style={{ color: 'var(--nx-gold-400)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelected((i) => (filtered.length ? (i + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelected((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
              } else if (e.key === 'Enter' && filtered[selected]) {
                e.preventDefault();
                go(filtered[selected].href);
              }
            }}
            placeholder="Jump to a game, chat, or page…"
            aria-label="Search commands"
            style={{
              flex: 1,
              minWidth: 0,
              background: 'transparent',
              border: 0,
              outline: 'none',
              color: 'var(--nx-ink-heading)',
              fontSize: 15,
            }}
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close command palette"
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 8,
              color: 'var(--nx-ink-muted)',
              padding: '3px 7px',
              fontSize: 11,
              cursor: 'pointer',
            }}
          >
            ESC
          </button>
        </div>

        <div style={{ maxHeight: 360, overflowY: 'auto', padding: 8, display: 'grid', gap: 2 }}>
          {filtered.length === 0 ? (
            <p className="subtle" style={{ textAlign: 'center', padding: '24px 0', margin: 0, fontSize: 13 }}>
              No matching pages or games.
            </p>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`nx-cmd-item${idx === selected ? ' is-selected' : ''}`}
                onMouseEnter={() => setSelected(idx)}
                onClick={() => go(item.href)}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <NexoraIcon name={item.icon} size={17} />
                  <strong>{item.label}</strong>
                </span>
                <span className="subtle" style={{ fontSize: 11 }}>{item.hint}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
