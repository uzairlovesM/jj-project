'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  applyC4Move,
  C4_COLS,
  C4_ROWS,
  createInitialC4State,
  findDropRow,
  pickSmartAiColumn,
  type C4State,
} from '@/lib/arena/connect4';

type PlayerInfo = { id: string; display_name: string; username: string };

type RoomPayload = {
  id: string;
  code: string;
  visibility: string;
  host_id: string;
  guest_id: string | null;
  turn_profile_id: string | null;
  winner_id: string | null;
  status: 'waiting' | 'playing' | 'finished' | 'cancelled';
  state: C4State;
  last_move_at: string | null;
  role: 'host' | 'guest' | 'spectator';
  isExpired: boolean;
  host: PlayerInfo;
  guest: PlayerInfo | null;
};

function playTone(freq: number, duration = 0.08, enabled = true) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Ignore audio context blocks
  }
}

export function Connect4Client() {
  const router = useRouter();
  const params = useSearchParams();
  const roomCode = (params.get('room') || '').trim().toUpperCase();
  const isAiMode = params.get('mode') === 'ai' || !roomCode;

  const [soundOn, setSoundOn] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Local AI Game State
  const [aiState, setAiState] = useState<C4State>(() => createInitialC4State());
  const [aiTurn, setAiTurn] = useState<1 | 2>(1);
  const [aiThinking, setAiThinking] = useState(false);

  // Live Multiplayer Room State
  const [room, setRoom] = useState<RoomPayload | null>(null);
  const [loading, setLoading] = useState(!isAiMode);
  const [busy, setBusy] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'live' | 'syncing'>('connecting');
  const [waitSeconds, setWaitSeconds] = useState(30);
  const [turnSeconds, setTurnSeconds] = useState(20);
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadRoom = useCallback(async (autoJoin = false) => {
    if (!roomCode || isAiMode) return;
    try {
      const res = await fetch(`/api/arena/rooms/${roomCode}`, { cache: 'no-store' });
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/arena/connect-4?room=${roomCode}`)}`);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.room) {
        setError(data.error || `Room ${roomCode} was not found.`);
        setRoom(null);
        setLoading(false);
        return;
      }

      const loaded = data.room as RoomPayload;
      setRoom(loaded);
      setError('');

      if (autoJoin && loaded.role === 'spectator' && loaded.status === 'waiting' && !loaded.guest_id && !loaded.isExpired) {
        const joinRes = await fetch(`/api/arena/rooms/${roomCode}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'join' }),
        });
        const joinData = await joinRes.json();
        if (joinRes.ok && joinData.room) {
          setRoom(joinData.room);
          setNotice('You joined the match! Gold moves first.');
          playTone(540, 0.12, soundOn);
        } else if (!joinRes.ok) {
          setError(joinData.error || 'Could not join match.');
        }
      }
    } catch {
      setRealtimeStatus('syncing');
    } finally {
      setLoading(false);
    }
  }, [roomCode, isAiMode, router, soundOn]);

  // Initial load + Realtime subscription + resilient polling fallback
  useEffect(() => {
    if (isAiMode || !roomCode) return;
    void loadRoom(true);

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`arena:${roomCode}`)
      .on('broadcast', { event: 'room_update' }, () => {
        void loadRoom(false);
      })
      .subscribe((status: string) => {
        if (status === 'SUBSCRIBED') setRealtimeStatus('live');
        else setRealtimeStatus('syncing');
      });

    pollRef.current = setInterval(() => {
      void loadRoom(false);
    }, 3500);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      void supabase.removeChannel(channel);
    };
  }, [isAiMode, roomCode, loadRoom]);

  // 30-second waiting lobby countdown
  useEffect(() => {
    if (isAiMode || room?.status !== 'waiting') return;
    setWaitSeconds(30);
    const t = setInterval(() => {
      setWaitSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [isAiMode, room?.status]);

  // 20-second turn timer
  useEffect(() => {
    if (isAiMode || room?.status !== 'playing' || !room.last_move_at) {
      setTurnSeconds(20);
      return;
    }
    const tick = () => {
      const elapsed = Math.floor((Date.now() - new Date(room.last_move_at!).getTime()) / 1000);
      setTurnSeconds(Math.max(0, 20 - elapsed));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [isAiMode, room?.status, room?.last_move_at]);

  function broadcastUpdate() {
    if (!roomCode) return;
    const supabase = createSupabaseBrowserClient();
    void supabase.channel(`arena:${roomCode}`).send({
      type: 'broadcast',
      event: 'room_update',
      payload: { at: Date.now() },
    });
  }

  async function handleLiveMove(col: number) {
    if (!room || busy || room.status !== 'playing') return;
    const isMyTurn =
      (room.role === 'host' && room.turn_profile_id === room.host_id) ||
      (room.role === 'guest' && room.turn_profile_id === room.guest_id);
    if (!isMyTurn) return;

    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/arena/rooms/${room.code}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'move', col }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not play move.');
        return;
      }
      setRoom(data.room);
      playTone(data.room.state?.winner ? 660 : 380, data.room.state?.winner ? 0.22 : 0.08, soundOn);
      broadcastUpdate();
    } catch {
      setError('Connection hiccup — syncing board…');
      void loadRoom(false);
    } finally {
      setBusy(false);
    }
  }

  function handleAiMove(col: number) {
    if (aiTurn !== 1 || aiThinking || aiState.winner !== null) return;
    const move = applyC4Move(aiState, col, 1);
    if (!move.ok) return;
    setAiState(move.state);
    playTone(move.state.winner ? 660 : 380, move.state.winner ? 0.22 : 0.08, soundOn);
    if (move.state.winner !== null) return;

    setAiTurn(2);
    setAiThinking(true);
    setTimeout(() => {
      const aiCol = pickSmartAiColumn(move.state, 2);
      const reply = applyC4Move(move.state, aiCol, 2);
      if (reply.ok) {
        setAiState(reply.state);
        playTone(reply.state.winner ? 240 : 310, reply.state.winner ? 0.22 : 0.08, soundOn);
      }
      setAiTurn(1);
      setAiThinking(false);
    }, 450);
  }

  async function roomAction(action: 'rematch' | 'cancel' | 'claim_timeout') {
    if (!room || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/arena/rooms/${room.code}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Action failed.');
        return;
      }
      if (data.room) setRoom(data.room);
      broadcastUpdate();
      if (action === 'cancel') router.push('/arena');
    } catch {
      setError('Network error. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function copyInvite() {
    if (!room) return;
    const link = `${window.location.origin}/arena/connect-4?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(link);
      setNotice('Invite link copied!');
    } catch {
      setNotice(`Share code: ${room.code}`);
    }
  }

  const activeState: C4State = isAiMode ? aiState : (room?.state ?? createInitialC4State());
  const winningSet = useMemo(() => {
    const set = new Set<string>();
    for (const [r, c] of activeState.winningLine ?? []) {
      set.add(`${r},${c}`);
    }
    return set;
  }, [activeState.winningLine]);

  const isMyTurn = isAiMode
    ? aiTurn === 1 && !aiThinking && aiState.winner === null
    : Boolean(
        room &&
          room.status === 'playing' &&
          ((room.role === 'host' && room.turn_profile_id === room.host_id) ||
            (room.role === 'guest' && room.turn_profile_id === room.guest_id)),
      );

  const statusText = useMemo(() => {
    if (isAiMode) {
      if (aiState.winner === 1) return '🏆 You defeated the Smart AI!';
      if (aiState.winner === 2) return '🤖 Smart AI won this round!';
      if (aiState.winner === 'draw') return '🤝 It’s a draw!';
      return aiThinking ? 'AI is thinking…' : 'Your turn (Gold)';
    }
    if (!room) return 'Loading…';
    if (room.isExpired) return 'This match invite expired.';
    if (room.status === 'cancelled') return 'Match was cancelled.';
    if (room.status === 'waiting') return 'Waiting for opponent…';
    if (room.status === 'finished') {
      if (room.state.winner === 'draw') return '🤝 It’s a draw!';
      if (room.winner_id === room.host_id) return `🏆 ${room.host.display_name} wins!`;
      return `🏆 ${room.guest?.display_name ?? 'Challenger'} wins!`;
    }
    if (room.role === 'spectator') return 'Spectating live match';
    return isMyTurn ? `Your turn (${room.role === 'host' ? 'Gold' : 'Amethyst'})` : 'Opponent’s turn…';
  }, [isAiMode, aiState.winner, aiThinking, room, isMyTurn]);

  return (
    <main className="page-main" style={{ display: 'grid', gap: '1.2rem', maxWidth: '760px', marginInline: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <Link href="/arena" className="text-action">← Back to Arena</Link>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          {!isAiMode && room && (
            <span
              style={{
                fontSize: '0.76rem',
                padding: '0.25rem 0.65rem',
                borderRadius: '999px',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            >
              {realtimeStatus === 'live' ? '🟢 Live' : '🟡 Syncing…'} · {room.code}
            </span>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '0.25rem 0.6rem', fontSize: '0.78rem' }}
            onClick={() => setSoundOn((v) => !v)}
          >
            {soundOn ? '🔊 Sound' : '🔇 Muted'}
          </button>
        </div>
      </div>

      {/* Match Header */}
      <section className="panel panel-pad" style={{ display: 'grid', gap: '0.65rem', border: '1px solid rgba(250,204,21,0.22)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <span className="eyebrow">{isAiMode ? 'SOLO AI DUEL' : `${room?.visibility?.toUpperCase() || 'LIVE'} MATCH`}</span>
            <h1 className="display" style={{ margin: 0, fontSize: '1.45rem' }}>{statusText}</h1>
          </div>
          {!isAiMode && room?.status === 'playing' && (
            <span style={{ fontWeight: 700, fontSize: '0.9rem', color: turnSeconds <= 5 ? '#f87171' : '#facc15' }}>
              ⏱ {turnSeconds}s
            </span>
          )}
        </div>

        {/* Players Strip */}
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', fontSize: '0.84rem' }}>
          <span style={{ padding: '0.3rem 0.7rem', borderRadius: '999px', background: 'rgba(250,204,21,0.14)', border: '1px solid rgba(250,204,21,0.4)', color: '#facc15' }}>
            🟡 {isAiMode ? 'You' : room?.host.display_name ?? 'Host'}
          </span>
          <span style={{ padding: '0.3rem 0.7rem', borderRadius: '999px', background: 'rgba(192,132,252,0.14)', border: '1px solid rgba(192,132,252,0.4)', color: '#e9d5ff' }}>
            🟣 {isAiMode ? 'Smart AI' : room?.guest?.display_name ?? 'Waiting…'}
          </span>
        </div>

        {/* 30s Waiting Room Lobby */}
        {!isAiMode && room?.status === 'waiting' && !room.isExpired && (
          <div style={{ marginTop: '0.4rem', padding: '0.9rem', borderRadius: '12px', background: 'rgba(255,255,255,0.04)', border: '1px dashed rgba(250,204,21,0.35)', display: 'grid', gap: '0.65rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.9rem' }}>
                {waitSeconds > 0 ? `Searching for opponent… (${waitSeconds}s)` : 'No opponent joined yet.'}
              </strong>
              <span style={{ letterSpacing: '0.16em', fontWeight: 700, color: '#facc15' }}>{room.code}</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button type="button" className="btn btn-primary" style={{ fontSize: '0.82rem' }} onClick={() => void copyInvite()}>
                Copy Invite Link
              </button>
              <a
                className="btn btn-secondary"
                style={{ fontSize: '0.82rem' }}
                href={`https://wa.me/?text=${encodeURIComponent(`Join my live Connect 4 Duel on Nexora! Code: ${room.code}\n${typeof window !== 'undefined' ? `${window.location.origin}/arena/connect-4?room=${room.code}` : ''}`)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp Share
              </a>
              {waitSeconds === 0 && (
                <>
                  <button type="button" className="btn btn-secondary" style={{ fontSize: '0.82rem' }} onClick={() => setWaitSeconds(30)}>
                    Keep Waiting (+30s)
                  </button>
                  <Link href="/arena/connect-4?mode=ai" className="btn btn-primary" style={{ fontSize: '0.82rem' }}>
                    Play vs Smart AI
                  </Link>
                </>
              )}
              <button type="button" className="btn btn-ghost" style={{ fontSize: '0.82rem' }} onClick={() => void roomAction('cancel')}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {notice && <p className="success" role="status" style={{ margin: 0 }}>{notice}</p>}
        {error && <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p>}
      </section>

      {/* Hybrid Glassmorphic Connect 4 Board */}
      {!loading && (isAiMode || room) && (
        <section
          aria-label="Connect 4 board"
          style={{
            padding: '0.85rem',
            borderRadius: '20px',
            background: 'linear-gradient(180deg, rgba(35,18,62,0.92), rgba(16,8,29,0.96))',
            border: '1px solid rgba(250,204,21,0.28)',
            boxShadow: '0 24px 60px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.12)',
            display: 'grid',
            gap: '0.45rem',
            maxWidth: '560px',
            width: '100%',
            marginInline: 'auto',
          }}
        >
          {/* Column Drop Buttons */}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${C4_COLS}, 1fr)`, gap: '0.35rem' }}>
            {Array.from({ length: C4_COLS }, (_, col) => {
              const canDrop = isMyTurn && !busy && findDropRow(activeState.board, col) !== -1;
              return (
                <button
                  key={col}
                  type="button"
                  disabled={!canDrop}
                  onMouseEnter={() => setHoverCol(col)}
                  onMouseLeave={() => setHoverCol(null)}
                  onClick={() => (isAiMode ? handleAiMove(col) : void handleLiveMove(col))}
                  aria-label={`Drop disc in column ${col + 1}`}
                  style={{
                    height: '28px',
                    borderRadius: '999px',
                    border: 'none',
                    cursor: canDrop ? 'pointer' : 'not-allowed',
                    background:
                      hoverCol === col && canDrop
                        ? isAiMode || room?.role === 'host'
                          ? 'rgba(250,204,21,0.38)'
                          : 'rgba(192,132,252,0.38)'
                        : 'rgba(255,255,255,0.06)',
                    color: canDrop ? '#facc15' : 'rgba(255,255,255,0.25)',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    transition: 'background 0.15s ease',
                  }}
                >
                  ▼
                </button>
              );
            })}
          </div>

          {/* 6x7 Grid */}
          <div style={{ display: 'grid', gridTemplateRows: `repeat(${C4_ROWS}, 1fr)`, gap: '0.35rem' }}>
            {activeState.board.map((row, rIdx) => (
              <div key={rIdx} style={{ display: 'grid', gridTemplateColumns: `repeat(${C4_COLS}, 1fr)`, gap: '0.35rem' }}>
                {row.map((cell, cIdx) => {
                  const isWin = winningSet.has(`${rIdx},${cIdx}`);
                  const isLast = activeState.lastMove?.row === rIdx && activeState.lastMove?.col === cIdx;
                  const canDropHere = isMyTurn && !busy && findDropRow(activeState.board, cIdx) !== -1;

                  const discBg =
                    cell === 1
                      ? 'radial-gradient(circle at 30% 28%, #fef08a 0%, #facc15 45%, #b45309 100%)'
                      : cell === 2
                        ? 'radial-gradient(circle at 30% 28%, #f3e8ff 0%, #a855f7 48%, #4c1d95 100%)'
                        : 'radial-gradient(circle at 50% 40%, #090412 0%, #150a26 100%)';

                  return (
                    <button
                      key={cIdx}
                      type="button"
                      disabled={!canDropHere}
                      onClick={() => (isAiMode ? handleAiMove(cIdx) : void handleLiveMove(cIdx))}
                      aria-label={`Row ${rIdx + 1} Column ${cIdx + 1}`}
                      style={{
                        aspectRatio: '1 / 1',
                        width: '100%',
                        borderRadius: '50%',
                        border: isWin
                          ? '3px solid #ffffff'
                          : isLast
                            ? '2px solid rgba(255,255,255,0.6)'
                            : '1px solid rgba(255,255,255,0.08)',
                        background: discBg,
                        boxShadow: isWin
                          ? '0 0 22px #facc15, inset 0 2px 6px rgba(255,255,255,0.5)'
                          : cell !== 0
                            ? '0 6px 14px rgba(0,0,0,0.45), inset 0 2px 4px rgba(255,255,255,0.35)'
                            : 'inset 0 4px 10px rgba(0,0,0,0.65)',
                        cursor: canDropHere ? 'pointer' : 'default',
                        padding: 0,
                        transform: cell !== 0 ? 'scale(1)' : 'scale(0.97)',
                        transition: 'transform 0.16s ease, box-shadow 0.2s ease',
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Action Footer */}
      <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '0.65rem' }}>
        {isAiMode && aiState.winner !== null && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setAiState(createInitialC4State());
              setAiTurn(1);
              setAiThinking(false);
            }}
          >
            Play Again
          </button>
        )}
        {!isAiMode && room?.status === 'finished' && room.role !== 'spectator' && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void roomAction('rematch')}>
            Rematch
          </button>
        )}
        {!isAiMode && room?.status === 'playing' && !isMyTurn && turnSeconds === 0 && room.role !== 'spectator' && (
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void roomAction('claim_timeout')}>
            Claim Timeout Win
          </button>
        )}
        {!isAiMode && room && (
          <button type="button" className="btn btn-ghost" onClick={() => void copyInvite()}>
            Share Match Link
          </button>
        )}
      </div>
    </main>
  );
}
