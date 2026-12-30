'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { NexoraIcon } from '@/components/ui/nexora-icon';
import { SpotlightGrid } from '@/components/spotlight-grid';

type PublicRoom = {
  id: string;
  code: string;
  game_type: string;
  created_at: string;
  isMine: boolean;
  host: { display_name: string; username: string } | null;
};

type LobbyStats = {
  connect4Wins: number;
  wordRaceSolves: number;
};

type ArenaGame = 'ludo' | 'chess' | 'connect4';

function gameRoute(gameType: string, code: string) {
  if (gameType === 'ludo') return `/arena/ludo?room=${code}`;
  if (gameType === 'chess') return `/arena/chess?room=${code}`;
  return `/arena/connect-4?room=${code}`;
}

function gameLabel(gameType: string) {
  if (gameType === 'ludo') return 'Ludo Royal';
  if (gameType === 'chess') return 'Pro Chess';
  return 'Connect 4';
}

export function ArenaHubClient() {
  const router = useRouter();
  const [rooms, setRooms] = useState<PublicRoom[]>([]);
  const [stats, setStats] = useState<LobbyStats>({ connect4Wins: 0, wordRaceSolves: 0 });
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');

  async function loadLobby() {
    setError('');
    try {
      const res = await fetch('/api/arena/rooms', { cache: 'no-store' });
      if (res.status === 401) {
        setSignedOut(true);
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (res.ok) {
        setRooms(Array.isArray(data.rooms) ? data.rooms : []);
        if (data.stats) setStats(data.stats);
      }
    } catch {
      setError('Could not refresh live rooms. Check your connection.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLobby();
    const timer = setInterval(() => void loadLobby(), 12000);
    return () => clearInterval(timer);
  }, []);

  async function startMatch(mode: 'quick_join' | 'create', visibility: 'public' | 'private', gameType: ArenaGame) {
    if (busyAction) return;
    setBusyAction(`${gameType}:${mode}:${visibility}`);
    setError('');
    try {
      const res = await fetch('/api/arena/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, visibility, gameType }),
      });
      if (res.status === 401) {
        router.push('/login?next=/arena');
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.room?.code) {
        throw new Error(data.error || 'Could not start match.');
      }
      router.push(gameRoute(data.room.game_type || gameType, data.room.code));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Matchmaking failed.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleJoinCode(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length !== 6) {
      setError('Enter a valid 6-character room code (e.g. NX4K9P).');
      return;
    }
    setBusyAction('join:code');
    setError('');
    try {
      const res = await fetch(`/api/arena/rooms/${cleaned}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.room) {
        setError(data.error || `Room ${cleaned} was not found.`);
        return;
      }
      router.push(gameRoute(data.room.game_type, cleaned));
    } catch {
      setError('Could not look up room code. Check your connection.');
    } finally {
      setBusyAction('');
    }
  }

  return (
    <main className="page-main nx-enter" style={{ display: 'grid', gap: '1.75rem' }}>
      <section
        className="panel nx-glow-frame nx-border-beam"
        style={{
          position: 'relative',
          overflow: 'hidden',
          padding: '2rem 1.5rem',
          background: 'linear-gradient(135deg, rgba(24,11,42,0.96), rgba(14,7,26,0.98))',
          border: '1px solid rgba(250, 204, 21, 0.25)',
          display: 'grid',
          gap: '1.25rem',
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'grid', gap: '0.6rem', maxWidth: '640px', position: 'relative', zIndex: 2 }}>
          <span className="eyebrow">NEXORA ARENA · LIVE MULTIPLAYER</span>
          <h1 className="display page-title" style={{ margin: 0 }}>Play sharp. Duel live.</h1>
          <p className="muted" style={{ margin: 0 }}>
            Jump into real-time Ludo Royal, Pro Chess, and Connect 4 duels via Quick Join, invite friends with a private code, or race the daily 5-letter word.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginTop: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-primary nx-press"
              disabled={Boolean(busyAction)}
              onClick={() => void startMatch('quick_join', 'public', 'ludo')}
            >
              {busyAction === 'ludo:quick_join:public' ? 'Finding…' : '🎲 Quick Join Ludo'}
            </button>
            <button
              type="button"
              className="btn btn-secondary nx-press"
              disabled={Boolean(busyAction)}
              onClick={() => void startMatch('quick_join', 'public', 'chess')}
            >
              {busyAction === 'chess:quick_join:public' ? 'Finding…' : '♔ Quick Join Chess'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={Boolean(busyAction)}
              onClick={() => void startMatch('quick_join', 'public', 'connect4')}
            >
              {busyAction === 'connect4:quick_join:public' ? 'Finding…' : '⚡ Connect 4 Live'}
            </button>
            <Link href="/arena/arcade" className="btn btn-secondary nx-press">
              ♟ Pro Arcade (74+ Variants)
            </Link>
          </div>
          {!signedOut && (
            <div style={{ display: 'flex', gap: '1.25rem', marginTop: '0.4rem', fontSize: '0.84rem', color: 'var(--ink-300)' }}>
              <span><strong style={{ color: '#facc15' }}>{stats.connect4Wins}</strong> Arena wins</span>
              <span><strong style={{ color: '#c084fc' }}>{stats.wordRaceSolves}</strong> Word Race solves</span>
            </div>
          )}
        </div>
      </section>

      {error && (
        <div className="error-notice" role="alert">
          <span className="error-notice-icon" aria-hidden="true">!</span>
          <p>{error}</p>
        </div>
      )}

      <SpotlightGrid>
      <div className="nx-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1.25rem' }}>
        <article className="panel nx-spotlight-card" style={{ overflow: 'hidden', display: 'grid', border: '1px solid rgba(250,204,21,0.35)' }}>
          <div style={{ position: 'relative', aspectRatio: '4 / 3', background: '#120820' }}>
            <Image src="/art/party-room.webp" alt="Ludo Royal" fill sizes="(max-width: 768px) 100vw, 50vw" style={{ objectFit: 'cover' }} />
            <span className="arena-mode-badge is-live" style={{ position: 'absolute', top: '0.85rem', left: '0.85rem' }}>LIVE MULTIPLAYER · AI</span>
          </div>
          <div className="panel-pad" style={{ display: 'grid', gap: '0.65rem' }}>
            <h2 className="display" style={{ margin: 0, fontSize: '1.35rem' }}>Ludo Royal</h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
              Full 15×15 classic board with server-verified dice, real-time multiplayer rooms, Private Invite codes, 3 Smart AI bots, and 2–4P local play.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
              <button type="button" className="btn btn-primary nx-press" disabled={Boolean(busyAction)} onClick={() => void startMatch('quick_join', 'public', 'ludo')}>
                Quick Join
              </button>
              <button type="button" className="btn btn-secondary nx-press" disabled={Boolean(busyAction)} onClick={() => void startMatch('create', 'private', 'ludo')}>
                Private Room
              </button>
              <Link href="/arena/ludo" className="btn btn-ghost">Solo / Local</Link>
            </div>
          </div>
        </article>

        <article className="panel nx-spotlight-card" style={{ overflow: 'hidden', display: 'grid', border: '1px solid rgba(192,132,252,0.35)' }}>
          <div style={{ position: 'relative', aspectRatio: '4 / 3', background: '#120820' }}>
            <Image src="/art/league-crown.webp" alt="Pro Chess Arena" fill sizes="(max-width: 768px) 100vw, 50vw" style={{ objectFit: 'cover' }} />
            <span className="arena-mode-badge is-live" style={{ position: 'absolute', top: '0.85rem', left: '0.85rem' }}>LIVE MULTIPLAYER · CHESS.JS</span>
          </div>
          <div className="panel-pad" style={{ display: 'grid', gap: '0.65rem' }}>
            <h2 className="display" style={{ margin: 0, fontSize: '1.35rem' }}>Pro Chess Arena</h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
              Real-time multiplayer chess powered by chess.js + react-chessboard. Server-validated moves, Quick Join, Private Invite rooms, and Smart AI.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
              <button type="button" className="btn btn-primary nx-press" disabled={Boolean(busyAction)} onClick={() => void startMatch('quick_join', 'public', 'chess')}>
                Quick Join
              </button>
              <button type="button" className="btn btn-secondary nx-press" disabled={Boolean(busyAction)} onClick={() => void startMatch('create', 'private', 'chess')}>
                Private Room
              </button>
              <Link href="/arena/chess" className="btn btn-ghost">Solo / Local</Link>
            </div>
          </div>
        </article>

        <article className="panel nx-spotlight-card" style={{ overflow: 'hidden', display: 'grid', border: '1px solid rgba(250,204,21,0.22)' }}>
          <div style={{ position: 'relative', aspectRatio: '4 / 3', background: '#120820' }}>
            <Image src="/art/duel-signal.webp" alt="Connect 4 Duel" fill sizes="(max-width: 768px) 100vw, 50vw" style={{ objectFit: 'cover' }} />
            <span className="arena-mode-badge is-live" style={{ position: 'absolute', top: '0.85rem', left: '0.85rem' }}>1v1 LIVE · AI BOT</span>
          </div>
          <div className="panel-pad" style={{ display: 'grid', gap: '0.65rem' }}>
            <h2 className="display" style={{ margin: 0, fontSize: '1.35rem' }}>Connect 4 Duel</h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
              Drop glowing gold &amp; amethyst discs in real time. Race to 4-in-a-row against friends, Quick Join strangers, or our Smart AI.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
              <button type="button" className="btn btn-primary nx-press" disabled={Boolean(busyAction)} onClick={() => void startMatch('quick_join', 'public', 'connect4')}>
                Quick Join
              </button>
              <Link href="/arena/connect-4?mode=ai" className="btn btn-secondary nx-press">Solo AI</Link>
            </div>
          </div>
        </article>

        <article className="panel nx-spotlight-card" style={{ overflow: 'hidden', display: 'grid', border: '1px solid rgba(192,132,252,0.28)' }}>
          <div style={{ position: 'relative', aspectRatio: '4 / 3', background: '#120820' }}>
            <Image src="/art/daily-pulse.webp" alt="Daily Word Race" fill sizes="(max-width: 768px) 100vw, 50vw" style={{ objectFit: 'cover' }} />
            <span className="arena-mode-badge is-live" style={{ position: 'absolute', top: '0.85rem', left: '0.85rem' }}>DAILY RACE</span>
          </div>
          <div className="panel-pad" style={{ display: 'grid', gap: '0.65rem' }}>
            <h2 className="display" style={{ margin: 0, fontSize: '1.35rem' }}>Daily Word Race</h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
              One secret 5-letter word every day for everyone. Solve in 6 tries, beat the clock, and share your golden grid with your circle.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
              <Link href="/arena/word-race" className="btn btn-primary nx-press">Play today’s word <NexoraIcon name="arrow-up-right" size={16} /></Link>
            </div>
          </div>
        </article>

        <article className="panel nx-lift nx-spotlight-card" style={{ overflow: 'hidden', display: 'grid', border: '1px solid rgba(250,204,21,0.38)' }}>
          <div style={{ position: 'relative', aspectRatio: '4 / 3', background: 'radial-gradient(circle at 30% 25%, rgba(250,204,21,0.3), transparent 55%), linear-gradient(145deg, #161028, #0b0714)', display: 'grid', placeItems: 'center', padding: '1.5rem' }}>
            <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 38px)', gap: 8 }}>
              {[0,1,2,3,4,5,6,7,8].map((i) => (
                <span key={i} style={{ width: 38, height: 38, borderRadius: 10, background: [1,4,5,8].includes(i) ? 'linear-gradient(145deg, #fde047, #f59e0b)' : 'rgba(255,255,255,0.08)', boxShadow: [1,4,5,8].includes(i) ? '0 0 18px rgba(250,204,21,0.55)' : 'none', border: '1px solid rgba(255,255,255,0.12)' }} />
              ))}
            </div>
            <span className="arena-mode-badge is-live" style={{ position: 'absolute', top: '0.85rem', left: '0.85rem' }}>NEW · SOLO ARCADE</span>
          </div>
          <div className="panel-pad" style={{ display: 'grid', gap: '0.65rem' }}>
            <h2 className="display" style={{ margin: 0, fontSize: '1.35rem' }}>Memory Matrix</h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
              Memorize glowing golden sequences across evolving 3×3 to 6×6 grids. Classic, Blitz, and Zen modes with streak multipliers and saved high scores.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
              <Link href="/arena/memory-matrix" className="btn btn-primary nx-press">Play Matrix <NexoraIcon name="play" size={15} /></Link>
            </div>
          </div>
        </article>

        <article className="panel nx-lift nx-spotlight-card" style={{ overflow: 'hidden', display: 'grid', border: '1px solid rgba(192,132,252,0.4)' }}>
          <div style={{ position: 'relative', aspectRatio: '4 / 3', background: 'radial-gradient(circle at 70% 30%, rgba(192,132,252,0.34), transparent 55%), radial-gradient(circle at 25% 75%, rgba(250,204,21,0.25), transparent 50%), linear-gradient(145deg, #160c2b, #0b0714)', display: 'grid', placeItems: 'center' }}>
            <div aria-hidden="true" style={{ position: 'relative', width: 150, height: 110 }}>
              <span style={{ position: 'absolute', left: 18, top: 20, width: 46, height: 46, borderRadius: '50%', background: 'radial-gradient(circle at 30% 30%, #fef9c3, #facc15 55%, #b45309)', boxShadow: '0 0 24px rgba(250,204,21,0.7)' }} />
              <span style={{ position: 'absolute', right: 16, top: 12, width: 38, height: 38, borderRadius: '50%', background: 'radial-gradient(circle at 30% 30%, #f5d0fe, #c084fc 55%, #6b21a8)', boxShadow: '0 0 22px rgba(192,132,252,0.75)' }} />
              <span style={{ position: 'absolute', left: 66, bottom: 8, width: 32, height: 32, borderRadius: '50%', background: 'radial-gradient(circle at 30% 30%, #fca5a5, #dc2626 55%, #450a0a)', boxShadow: '0 0 18px rgba(239,68,68,0.65)' }} />
            </div>
            <span className="arena-mode-badge is-live" style={{ position: 'absolute', top: '0.85rem', left: '0.85rem' }}>NEW · 30S REACTION</span>
          </div>
          <div className="panel-pad" style={{ display: 'grid', gap: '0.65rem' }}>
            <h2 className="display" style={{ margin: 0, fontSize: '1.35rem' }}>Reflex Orb</h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
              30-second high-speed reaction duel. Tap Gold &amp; Prism orbs (+1s) before their rings collapse, dodge red decoys, and track your live avg ms.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
              <Link href="/arena/reflex-orb" className="btn btn-primary nx-press">Play Reflex <NexoraIcon name="bolt" size={15} /></Link>
            </div>
          </div>
        </article>
      </div>
      </SpotlightGrid>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
        <div className="panel panel-pad" style={{ display: 'grid', gap: '0.8rem', alignContent: 'start' }}>
          <span className="eyebrow">PRIVATE MATCH</span>
          <h2 className="display" style={{ margin: 0, fontSize: '1.2rem' }}>Join with room code</h2>
          <form onSubmit={(e) => void handleJoinCode(e)} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              placeholder="e.g. NX4K9P"
              maxLength={6}
              aria-label="6-character room code"
              style={{ flex: '1 1 140px', textTransform: 'uppercase', letterSpacing: '0.16em', fontWeight: 700 }}
            />
            <button type="submit" className="btn btn-primary nx-press" disabled={busyAction === 'join:code'}>
              {busyAction === 'join:code' ? 'Joining…' : 'Join'}
            </button>
          </form>
        </div>

        <div className="panel panel-pad" style={{ display: 'grid', gap: '0.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span className="eyebrow">PUBLIC LOBBY</span>
              <h2 className="display" style={{ margin: 0, fontSize: '1.2rem' }}>Open rooms ({rooms.length})</h2>
            </div>
            <button type="button" className="btn btn-ghost" style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }} onClick={() => void loadLobby()}>
              Refresh
            </button>
          </div>
          {loading ? (
            <p className="muted" style={{ margin: 0 }}>Checking live rooms…</p>
          ) : signedOut ? (
            <p className="muted" style={{ margin: 0 }}>
              <Link href="/login?next=/arena" className="text-action">Sign in</Link> to see and join live public rooms.
            </p>
          ) : rooms.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              No public rooms waiting right now. Start one with <strong>Quick Join</strong>!
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              {rooms.map((room) => (
                <div
                  key={room.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '12px',
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.09)',
                    gap: '0.75rem',
                  }}
                >
                  <div>
                    <strong style={{ fontSize: '0.9rem', display: 'block' }}>{room.host?.display_name ?? 'Player'}</strong>
                    <span style={{ fontSize: '0.76rem', color: 'var(--ink-300)' }}>
                      Code: {room.code} · {gameLabel(room.game_type)}
                    </span>
                  </div>
                  <Link href={gameRoute(room.game_type, room.code)} className="btn btn-primary nx-press" style={{ padding: '0.35rem 0.8rem', fontSize: '0.8rem' }}>
                    {room.isMine ? 'Re-enter' : 'Join'}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
