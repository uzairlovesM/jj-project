'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { fireCaptureSparks, fireVictoryConfetti, triggerHaptic } from '@/lib/fx';
import type { ChessOnlineState } from '@/lib/arena/chess';

type ChessMode = 'ai' | 'local';
type PlayerInfo = { id: string; display_name: string; username: string };

type RoomPayload = {
  id: string;
  code: string;
  game_type: string;
  visibility: string;
  host_id: string;
  guest_id: string | null;
  turn_profile_id: string | null;
  winner_id: string | null;
  status: 'waiting' | 'playing' | 'finished' | 'cancelled';
  state: ChessOnlineState;
  last_move_at: string | null;
  role: 'host' | 'guest' | 'spectator';
  isExpired: boolean;
  host: PlayerInfo;
  guest: PlayerInfo | null;
};

const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function playChessSound(type: 'move' | 'capture' | 'check', enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = type === 'check' ? 'triangle' : 'sine';
    osc.frequency.value = type === 'capture' ? 280 : type === 'check' ? 560 : 420;
    gain.gain.value = 0.05;
    osc.start();
    osc.stop(ctx.currentTime + (type === 'check' ? 0.14 : 0.06));
  } catch {
    // ignore audio block
  }
}

export function ChessClient() {
  const router = useRouter();
  const params = useSearchParams();
  const roomCode = (params.get('room') || '').trim().toUpperCase();
  const isOnline = Boolean(roomCode);

  const gameRef = useRef(new Chess());
  const [fen, setFen] = useState(gameRef.current.fen());
  const [mode, setMode] = useState<ChessMode>('ai');
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [soundOn, setSoundOn] = useState(true);
  const [thinking, setThinking] = useState(false);

  const [room, setRoom] = useState<RoomPayload | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(isOnline);
  const [matchBusy, setMatchBusy] = useState('');
  const [liveBusy, setLiveBusy] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'live' | 'syncing'>('connecting');
  const [turnSeconds, setTurnSeconds] = useState(25);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadRoom = useCallback(async (autoJoin = false) => {
    if (!roomCode) return;
    try {
      const res = await fetch(`/api/arena/rooms/${roomCode}`, { cache: 'no-store' });
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/arena/chess?room=${roomCode}`)}`);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.room) {
        setError(data.error || `Room ${roomCode} was not found.`);
        setRoom(null);
        setLoadingRoom(false);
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
          setNotice('You joined as Black! Waiting for White’s opening move.');
          playChessSound('check', soundOn);
          const supabase = createSupabaseBrowserClient();
          void supabase.channel(`arena:${roomCode}`).send({ type: 'broadcast', event: 'room_update', payload: { at: Date.now() } });
        } else if (!joinRes.ok) {
          setError(joinData.error || 'Could not join match.');
        }
      }
    } catch {
      setRealtimeStatus('syncing');
    } finally {
      setLoadingRoom(false);
    }
  }, [roomCode, router, soundOn]);

  useEffect(() => {
    if (!isOnline) return;
    setLoadingRoom(true);
    void loadRoom(true);

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`arena:${roomCode}`)
      .on('broadcast', { event: 'room_update' }, () => {
        void loadRoom(false);
      })
      .subscribe((status: string) => {
        setRealtimeStatus(status === 'SUBSCRIBED' ? 'live' : 'syncing');
      });

    pollRef.current = setInterval(() => void loadRoom(false), 3000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      void supabase.removeChannel(channel);
    };
  }, [isOnline, roomCode, loadRoom]);

  useEffect(() => {
    if (!isOnline || room?.status !== 'playing' || !room.last_move_at) {
      setTurnSeconds(25);
      return;
    }
    const tick = () => {
      const elapsed = Math.floor((Date.now() - new Date(room.last_move_at!).getTime()) / 1000);
      setTurnSeconds(Math.max(0, 25 - elapsed));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [isOnline, room?.status, room?.last_move_at]);

  function broadcastUpdate() {
    if (!roomCode) return;
    const supabase = createSupabaseBrowserClient();
    void supabase.channel(`arena:${roomCode}`).send({
      type: 'broadcast',
      event: 'room_update',
      payload: { at: Date.now() },
    });
  }

  async function startOnlineMatch(matchMode: 'quick_join' | 'create', visibility: 'public' | 'private') {
    if (matchBusy) return;
    setMatchBusy(`${matchMode}:${visibility}`);
    setError('');
    try {
      const res = await fetch('/api/arena/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: matchMode, visibility, gameType: 'chess' }),
      });
      if (res.status === 401) {
        router.push('/login?next=/arena/chess');
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.room?.code) {
        throw new Error(data.error || 'Could not create Chess room.');
      }
      router.push(`/arena/chess?room=${data.room.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Matchmaking failed.');
    } finally {
      setMatchBusy('');
    }
  }

  async function submitOnlineMove(from: string, to: string) {
    if (!room || liveBusy || room.status !== 'playing') return;
    setLiveBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/arena/rooms/${room.code}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'move', from, to, promotion: 'q' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Move could not be played.');
        void loadRoom(false);
        return;
      }
      setRoom(data.room);
      playChessSound(data.inCheck ? 'check' : data.isCapture ? 'capture' : 'move', soundOn);
      if (data.room?.state?.winner && data.room.state.winner !== 'draw') { fireVictoryConfetti('chess'); triggerHaptic('win'); }
      else if (data.inCheck) { fireCaptureSparks('#ef4444'); triggerHaptic('check'); }
      else if (data.isCapture) { fireCaptureSparks('#facc15'); triggerHaptic('capture'); }
      else { triggerHaptic('tap'); }
      broadcastUpdate();
    } catch {
      setError('Connection hiccup — syncing board…');
      void loadRoom(false);
    } finally {
      setLiveBusy(false);
    }
  }

  async function handleRoomAction(action: 'rematch' | 'cancel' | 'claim_timeout') {
    if (!room || liveBusy) return;
    setLiveBusy(true);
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
    } catch {
      setError('Network error. Please retry.');
    } finally {
      setLiveBusy(false);
    }
  }

  function copyInviteLink() {
    if (!roomCode || typeof window === 'undefined') return;
    const url = `${window.location.origin}/arena/chess?room=${roomCode}`;
    void navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function makeAiMove() {
    const chess = gameRef.current;
    if (chess.isGameOver() || chess.turn() !== 'b') return;
    setThinking(true);
    setTimeout(() => {
      const moves = chess.moves({ verbose: true });
      if (!moves.length) {
        setThinking(false);
        return;
      }
      let best = moves[0];
      let bestScore = -999;
      for (const m of moves) {
        let score = Math.random() * 0.6;
        if (m.captured) score += (PIECE_VALUES[m.captured] ?? 1) * 10;
        if (['d4', 'd5', 'e4', 'e5'].includes(m.to)) score += 1.8;
        const sim = new Chess(chess.fen());
        sim.move(m);
        if (sim.isCheckmate()) score += 1000;
        else if (sim.inCheck()) score += 4;
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
      const applied = chess.move(best);
      if (applied) {
        playChessSound(chess.inCheck() ? 'check' : applied.captured ? 'capture' : 'move', soundOn);
        if (chess.isCheckmate()) { fireVictoryConfetti('chess'); triggerHaptic('win'); }
        else if (chess.inCheck()) { fireCaptureSparks('#ef4444'); triggerHaptic('check'); }
        else if (applied.captured) { fireCaptureSparks('#facc15'); triggerHaptic('capture'); }
        setFen(chess.fen());
      }
      setThinking(false);
    }, 350);
  }

  const onlineState = room?.state;
  const myOnlineColor: 'w' | 'b' | null = room?.role === 'host' ? 'w' : room?.role === 'guest' ? 'b' : null;
  const isMyOnlineTurn =
    isOnline &&
    room?.status === 'playing' &&
    ((room.role === 'host' && room.turn_profile_id === room.host_id) ||
      (room.role === 'guest' && room.turn_profile_id === room.guest_id));

  const activeFen = isOnline ? (onlineState?.fen ?? new Chess().fen()) : fen;
  const effectiveOrientation: 'white' | 'black' = isOnline
    ? room?.role === 'guest'
      ? 'black'
      : 'white'
    : orientation;

  function onPieceDrop({ sourceSquare, targetSquare }: { sourceSquare: string; targetSquare: string | null }): boolean {
    if (!targetSquare) return false;

    if (isOnline) {
      if (!isMyOnlineTurn || liveBusy || !myOnlineColor) return false;
      try {
        const preview = new Chess(activeFen);
        const testMove = preview.move({ from: sourceSquare, to: targetSquare, promotion: 'q' });
        if (!testMove) return false;
        void submitOnlineMove(sourceSquare, targetSquare);
        return true;
      } catch {
        return false;
      }
    }

    if (thinking) return false;
    const chess = gameRef.current;
    if (chess.isGameOver()) return false;
    if (mode === 'ai' && chess.turn() !== 'w') return false;

    try {
      const move = chess.move({ from: sourceSquare, to: targetSquare, promotion: 'q' });
      if (!move) return false;
      playChessSound(chess.inCheck() ? 'check' : move.captured ? 'capture' : 'move', soundOn);
      if (chess.isCheckmate()) { fireVictoryConfetti('chess'); triggerHaptic('win'); }
      else if (chess.inCheck()) { fireCaptureSparks('#ef4444'); triggerHaptic('check'); }
      else if (move.captured) { fireCaptureSparks('#facc15'); triggerHaptic('capture'); }
      else { triggerHaptic('tap'); }
      setFen(chess.fen());
      if (mode === 'ai' && !chess.isGameOver()) {
        makeAiMove();
      }
      return true;
    } catch {
      return false;
    }
  }

  function reset(nextMode: ChessMode = mode) {
    if (isOnline) router.push('/arena/chess');
    setMode(nextMode);
    gameRef.current = new Chess();
    setFen(gameRef.current.fen());
    setThinking(false);
  }

  function undo() {
    if (isOnline) return;
    const chess = gameRef.current;
    chess.undo();
    if (mode === 'ai' && chess.turn() === 'b') chess.undo();
    setFen(chess.fen());
  }

  const statusText = useMemo(() => {
    if (isOnline) {
      if (room?.status === 'waiting') return 'Waiting for opponent…';
      if (room?.status === 'cancelled') return 'Match cancelled';
      if (onlineState?.winner) return onlineState.statusText;
      if (isMyOnlineTurn) return `Your Turn (${myOnlineColor === 'w' ? 'White' : 'Black'})`;
      return onlineState?.statusText || 'Opponent’s Turn';
    }
    const chess = new Chess(fen);
    if (chess.isCheckmate()) return `👑 Checkmate! ${chess.turn() === 'w' ? 'Black' : 'White'} wins!`;
    if (chess.isDraw() || chess.isStalemate()) return '🤝 Draw!';
    if (thinking) return 'AI is calculating…';
    if (chess.inCheck()) return `⚠️ Check! ${chess.turn() === 'w' ? 'White' : 'Black'} to move`;
    return chess.turn() === 'w' ? 'White to move' : 'Black to move';
  }, [isOnline, room?.status, onlineState?.winner, onlineState?.statusText, isMyOnlineTurn, myOnlineColor, fen, thinking]);

  const history = isOnline ? (onlineState?.history ?? []) : gameRef.current.history();

  return (
    <main className="page-main" style={{ display: 'grid', gap: '1.1rem', maxWidth: '720px', marginInline: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <Link href="/arena" className="text-action">← Back to Arena</Link>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {!isOnline && (
            <>
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: '0.28rem 0.68rem', fontSize: '0.76rem' }}
                disabled={Boolean(matchBusy)}
                onClick={() => void startOnlineMatch('quick_join', 'public')}
              >
                {matchBusy === 'quick_join:public' ? 'Finding…' : '⚡ Quick Join Online'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '0.28rem 0.65rem', fontSize: '0.76rem' }}
                disabled={Boolean(matchBusy)}
                onClick={() => void startOnlineMatch('create', 'private')}
              >
                {matchBusy === 'create:private' ? 'Creating…' : '🔒 Private Room'}
              </button>
            </>
          )}
          <button type="button" className={`btn ${!isOnline && mode === 'ai' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '0.28rem 0.6rem', fontSize: '0.76rem' }} onClick={() => reset('ai')}>vs AI</button>
          <button type="button" className={`btn ${!isOnline && mode === 'local' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '0.28rem 0.6rem', fontSize: '0.76rem' }} onClick={() => reset('local')}>2P Local</button>
          {!isOnline && (
            <button type="button" className="btn btn-ghost" style={{ padding: '0.28rem 0.55rem', fontSize: '0.76rem' }} onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>⇅ Flip</button>
          )}
          <button type="button" className="btn btn-ghost" style={{ padding: '0.28rem 0.55rem', fontSize: '0.76rem' }} onClick={() => setSoundOn((v) => !v)}>{soundOn ? '🔊' : '🔇'}</button>
        </div>
      </div>

      {isOnline && (
        <section className="panel panel-pad" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', border: '1px solid rgba(250,204,21,0.3)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span className="tag">Room {roomCode}</span>
            <span className="tag">{realtimeStatus === 'live' ? '🟢 Live' : '🟡 Syncing'}</span>
            {room && (
              <span className="muted" style={{ fontSize: '0.8rem' }}>
                ♔ {room.host.display_name} vs ♚ {room.guest?.display_name ?? 'Waiting…'}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" style={{ padding: '0.28rem 0.65rem', fontSize: '0.76rem' }} onClick={copyInviteLink}>
              {copied ? '✓ Link Copied' : 'Copy Invite Link'}
            </button>
            {room?.status === 'playing' && !isMyOnlineTurn && turnSeconds === 0 && room.role !== 'spectator' && (
              <button type="button" className="btn btn-primary" style={{ padding: '0.28rem 0.65rem', fontSize: '0.76rem' }} onClick={() => void handleRoomAction('claim_timeout')}>
                Claim Win (Timeout)
              </button>
            )}
          </div>
        </section>
      )}

      {error && (
        <div className="error-notice" role="alert">
          <span className="error-notice-icon" aria-hidden="true">!</span>
          <p>{error}</p>
        </div>
      )}
      {notice && <p className="success" role="status" style={{ margin: 0 }}>{notice}</p>}

      {loadingRoom ? (
        <div className="panel panel-pad"><p className="muted" style={{ margin: 0 }}>Joining Chess room {roomCode}…</p></div>
      ) : (
        <>
          <section className="panel panel-pad" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', border: '1px solid rgba(250,204,21,0.28)' }}>
            <div>
              <span className="eyebrow">
                {isOnline ? `PRO CHESS · LIVE MULTIPLAYER${room?.status === 'playing' ? ` · ${turnSeconds}s` : ''}` : 'PRO CHESS · CHESS.JS + REACT-CHESSBOARD'}
              </span>
              <h1 className="display" style={{ margin: 0, fontSize: '1.35rem' }}>{statusText}</h1>
              {isOnline && room?.status === 'waiting' && (
                <p className="muted" style={{ margin: '0.25rem 0 0', fontSize: '0.82rem' }}>
                  Share code <strong>{roomCode}</strong> so a friend can join as Black.
                </p>
              )}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {!isOnline && (
                <button type="button" className="btn btn-secondary" style={{ fontSize: '0.8rem' }} onClick={undo} disabled={history.length === 0 || thinking}>
                  Undo
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                style={{ fontSize: '0.8rem' }}
                disabled={liveBusy}
                onClick={() => (isOnline ? void handleRoomAction('rematch') : reset(mode))}
              >
                {isOnline ? 'Rematch' : 'New Game'}
              </button>
            </div>
          </section>

          <section
            className={statusText.includes('Check') ? 'chess-check-glow' : undefined}
            style={{
              width: '100%',
              maxWidth: '520px',
              marginInline: 'auto',
              padding: '10px',
              borderRadius: '18px',
              background: 'linear-gradient(145deg, #2d1845, #120820)',
              border: '2px solid rgba(250,204,21,0.4)',
              boxShadow: '0 26px 64px rgba(0,0,0,0.6)',
            }}
          >
            <Chessboard
              options={{
                position: activeFen,
                boardOrientation: effectiveOrientation,
                onPieceDrop,
                darkSquareStyle: { backgroundColor: '#3b2459' },
                lightSquareStyle: { backgroundColor: '#ede4d3' },
                boardStyle: { borderRadius: '10px', overflow: 'hidden' },
              }}
            />
          </section>

          {history.length > 0 && (
            <section className="panel panel-pad" style={{ display: 'grid', gap: '0.45rem' }}>
              <span className="eyebrow">MOVE HISTORY ({history.length})</span>
              <p className="muted" style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.6, wordSpacing: '0.25rem' }}>
                {history.join(' · ')}
              </p>
            </section>
          )}
        </>
      )}
    </main>
  );
}
