'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { fireCaptureSparks, fireVictoryConfetti, triggerHaptic } from '@/lib/fx';
import {
  createInitialLudoTokens,
  getLudoOuterIndex,
  getMovableLudoTokens,
  LUDO_COLOR_LABEL,
  LUDO_COLORS,
  LUDO_SAFE_INDICES,
  LUDO_START_INDEX,
  type LudoColor,
  type LudoOnlineState,
  type LudoTokensState,
} from '@/lib/arena/ludo';

type PlayerColor = LudoColor;
type GameMode = 'vs_ai' | 'local_2' | 'local_4';
type TokensState = LudoTokensState;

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
  state: LudoOnlineState;
  last_move_at: string | null;
  role: 'host' | 'guest' | 'spectator';
  isExpired: boolean;
  host: PlayerInfo;
  guest: PlayerInfo | null;
};

const COLOR_META: Record<PlayerColor, { label: string; main: string; light: string; dark: string; glow: string }> = {
  red: { label: 'Ruby', main: '#ef4444', light: '#fca5a5', dark: '#991b1b', glow: 'rgba(239,68,68,0.55)' },
  green: { label: 'Emerald', main: '#22c55e', light: '#86efac', dark: '#166534', glow: 'rgba(34,197,94,0.55)' },
  yellow: { label: 'Gold', main: '#facc15', light: '#fef08a', dark: '#a16207', glow: 'rgba(250,204,21,0.6)' },
  blue: { label: 'Sapphire', main: '#3b82f6', light: '#93c5fd', dark: '#1e40af', glow: 'rgba(59,130,246,0.55)' },
};

const OUTER_PATH: [number, number][] = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
  [6, 0],
];

const HOME_LANE: Record<PlayerColor, [number, number][]> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

const YARD_SPOTS: Record<PlayerColor, [number, number][]> = {
  red: [[2, 2], [2, 3], [3, 2], [3, 3]],
  green: [[2, 11], [2, 12], [3, 11], [3, 12]],
  yellow: [[11, 11], [11, 12], [12, 11], [12, 12]],
  blue: [[11, 2], [11, 3], [12, 2], [12, 3]],
};

function getTokenGridPos(color: PlayerColor, progress: number, tokenIdx: number): [number, number] {
  if (progress === -1) return YARD_SPOTS[color][tokenIdx];
  if (progress >= 56) {
    if (color === 'red') return [7, 6];
    if (color === 'green') return [6, 7];
    if (color === 'yellow') return [7, 8];
    return [8, 7];
  }
  if (progress >= 51) return HOME_LANE[color][progress - 51];
  const outerIdx = (LUDO_START_INDEX[color] + progress) % 52;
  return OUTER_PATH[outerIdx];
}

function playSound(type: 'dice' | 'move' | 'cut' | 'win', enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (type === 'dice') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 0.08);
      gain.gain.value = 0.05;
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
    } else if (type === 'move') {
      osc.type = 'sine';
      osc.frequency.value = 390;
      gain.gain.value = 0.05;
      osc.start();
      osc.stop(ctx.currentTime + 0.07);
    } else if (type === 'cut') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.18);
      gain.gain.value = 0.05;
      osc.start();
      osc.stop(ctx.currentTime + 0.19);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523, ctx.currentTime);
      osc.frequency.setValueAtTime(659, ctx.currentTime + 0.1);
      osc.frequency.setValueAtTime(784, ctx.currentTime + 0.2);
      gain.gain.value = 0.06;
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    }
  } catch {
    // ignore blocked audio
  }
}

const DICE_PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const DICE_FACE_ROTATION: Record<number, string> = {
  1: 'rotateX(0deg) rotateY(0deg)',
  2: 'rotateX(0deg) rotateY(-90deg)',
  3: 'rotateX(-90deg) rotateY(0deg)',
  4: 'rotateX(90deg) rotateY(0deg)',
  5: 'rotateX(0deg) rotateY(90deg)',
  6: 'rotateX(0deg) rotateY(180deg)',
};

function DiceFacePips({ value }: { value: number }) {
  const pips = DICE_PIPS[value] ?? DICE_PIPS[1];
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            alignSelf: 'center',
            justifySelf: 'center',
            background: pips.includes(i)
              ? value === 6
                ? 'radial-gradient(circle at 30% 30%, #f87171, #991b1b)'
                : 'radial-gradient(circle at 30% 30%, #3b265a, #11071f)'
              : 'transparent',
          }}
        />
      ))}
    </>
  );
}

function DiceFace({ value, rolling }: { value: number; rolling: boolean }) {
  return (
    <div className="dice-3d-stage" aria-label={`Dice showing ${value}`}>
      <div
        className={`dice-3d-cube${rolling ? ' is-rolling' : ''}`}
        style={rolling ? undefined : { transform: DICE_FACE_ROTATION[value] ?? DICE_FACE_ROTATION[1] }}
      >
        {[1, 2, 3, 4, 5, 6].map((face) => (
          <div key={face} className={`dice-3d-face dice-3d-face-${face}`}>
            <DiceFacePips value={face} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LudoClient() {
  const router = useRouter();
  const params = useSearchParams();
  const roomCode = (params.get('room') || '').trim().toUpperCase();
  const isOnline = Boolean(roomCode);

  const [soundOn, setSoundOn] = useState(true);
  const [matchBusy, setMatchBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [mode, setMode] = useState<GameMode>('vs_ai');
  const [tokens, setTokens] = useState<TokensState>(() => createInitialLudoTokens());
  const [turnIdx, setTurnIdx] = useState(0);
  const [dice, setDice] = useState(6);
  const [rolling, setRolling] = useState(false);
  const [rolled, setRolled] = useState(false);
  const [winner, setWinner] = useState<PlayerColor | null>(null);
  const [log, setLog] = useState('Roll the dice to start Ludo Royal!');
  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [room, setRoom] = useState<RoomPayload | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(isOnline);
  const [liveBusy, setLiveBusy] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'live' | 'syncing'>('connecting');
  const [turnSeconds, setTurnSeconds] = useState(25);
  const [copied, setCopied] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadRoom = useCallback(async (autoJoin = false) => {
    if (!roomCode) return;
    try {
      const res = await fetch(`/api/arena/rooms/${roomCode}`, { cache: 'no-store' });
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/arena/ludo?room=${roomCode}`)}`);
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
          setNotice('You joined as Gold! Waiting for Ruby to roll.');
          playSound('win', soundOn);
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
        body: JSON.stringify({ mode: matchMode, visibility, gameType: 'ludo' }),
      });
      if (res.status === 401) {
        router.push('/login?next=/arena/ludo');
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.room?.code) {
        throw new Error(data.error || 'Could not create Ludo room.');
      }
      router.push(`/arena/ludo?room=${data.room.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Matchmaking failed.');
    } finally {
      setMatchBusy('');
    }
  }

  async function handleOnlineRoll() {
    if (!room || liveBusy || room.status !== 'playing') return;
    setLiveBusy(true);
    setError('');
    playSound('dice', soundOn);
    triggerHaptic('dice');
    try {
      const res = await fetch(`/api/arena/rooms/${room.code}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'roll' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not roll dice.');
        return;
      }
      setRoom(data.room);
      broadcastUpdate();
    } catch {
      setError('Connection hiccup — syncing board…');
      void loadRoom(false);
    } finally {
      setLiveBusy(false);
    }
  }

  async function handleOnlineMove(tokenIdx: number) {
    if (!room || liveBusy || room.status !== 'playing') return;
    setLiveBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/arena/rooms/${room.code}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'move', tokenIdx }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not move token.');
        return;
      }
      setRoom(data.room);
      playSound(data.eventType === 'cut' ? 'cut' : data.eventType === 'win' || data.eventType === 'home' ? 'win' : 'move', soundOn);
      if (data.eventType === 'cut') { fireCaptureSparks('#ef4444'); triggerHaptic('capture'); }
      else if (data.eventType === 'win') { fireVictoryConfetti('gold'); triggerHaptic('win'); }
      else if (data.eventType === 'home') { fireCaptureSparks('#facc15'); triggerHaptic('win'); }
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
    const url = `${window.location.origin}/arena/ludo?room=${roomCode}`;
    void navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const localActivePlayers: PlayerColor[] = useMemo(() => (mode === 'local_2' ? ['red', 'yellow'] : LUDO_COLORS), [mode]);
  const localCurrentColor = localActivePlayers[turnIdx % localActivePlayers.length];
  const isAiTurn = !isOnline && mode === 'vs_ai' && localCurrentColor !== 'red' && !winner;

  const onlineState = room?.state;
  const activePlayers: PlayerColor[] = isOnline ? (onlineState?.activeColors ?? ['red', 'yellow']) : localActivePlayers;
  const displayTokens: TokensState = isOnline ? (onlineState?.tokens ?? createInitialLudoTokens()) : tokens;
  const currentColor: PlayerColor = isOnline ? (onlineState?.turnColor ?? 'red') : localCurrentColor;
  const displayDice = isOnline ? (onlineState?.dice ?? 6) : dice;
  const displayRolled = isOnline ? Boolean(onlineState?.rolled) : rolled;
  const displayWinner: PlayerColor | null = isOnline ? (onlineState?.winner ?? null) : winner;
  const myOnlineColor: PlayerColor | null = room?.role === 'host' ? 'red' : room?.role === 'guest' ? 'yellow' : null;
  const isMyOnlineTurn =
    isOnline &&
    room?.status === 'playing' &&
    ((room.role === 'host' && room.turn_profile_id === room.host_id) ||
      (room.role === 'guest' && room.turn_profile_id === room.guest_id));

  const movable = useMemo(() => {
    if (!displayRolled || displayWinner) return [];
    if (isOnline && !isMyOnlineTurn) return [];
    return getMovableLudoTokens(currentColor, displayDice, displayTokens);
  }, [displayRolled, displayWinner, isOnline, isMyOnlineTurn, currentColor, displayDice, displayTokens]);

  const nextLocalTurn = useCallback((keepTurn: boolean) => {
    setRolled(false);
    if (!keepTurn) {
      setTurnIdx((prev) => (prev + 1) % localActivePlayers.length);
    }
  }, [localActivePlayers.length]);

  const executeLocalMove = useCallback((color: PlayerColor, tokenIdx: number, roll: number) => {
    let captured = false;
    let reachedHome = false;
    let won = false;

    setTokens((prev) => {
      const next: TokensState = {
        red: [...prev.red],
        green: [...prev.green],
        yellow: [...prev.yellow],
        blue: [...prev.blue],
      };
      const curProg = next[color][tokenIdx];
      const targetProg = curProg === -1 ? 0 : curProg + roll;
      next[color][tokenIdx] = targetProg;
      if (targetProg === 56) reachedHome = true;

      const outer = getLudoOuterIndex(color, targetProg);
      if (outer !== null && !LUDO_SAFE_INDICES.has(outer)) {
        for (const other of localActivePlayers) {
          if (other === color) continue;
          next[other].forEach((opProg, opIdx) => {
            if (getLudoOuterIndex(other, opProg) === outer) {
              next[other][opIdx] = -1;
              captured = true;
            }
          });
        }
      }
      if (next[color].every((p) => p === 56)) won = true;
      return next;
    });

    if (won) {
      setWinner(color);
      setRolled(false);
      setLog(`👑 ${COLOR_META[color].label} wins Ludo Royal!`);
      playSound('win', soundOn);
      fireVictoryConfetti(color === 'red' ? 'ruby' : 'gold');
      triggerHaptic('win');
      return;
    }
    if (captured) {
      playSound('cut', soundOn);
      fireCaptureSparks(COLOR_META[color].main);
      triggerHaptic('capture');
      setLog(`💥 ${COLOR_META[color].label} captured a token! Roll again.`);
      nextLocalTurn(true);
      return;
    }
    if (reachedHome) {
      playSound('win', soundOn);
      fireCaptureSparks('#facc15');
      triggerHaptic('win');
      setLog(`🏠 ${COLOR_META[color].label} brought a token home! Roll again.`);
      nextLocalTurn(true);
      return;
    }
    playSound('move', soundOn);
    triggerHaptic('tap');
    if (roll === 6) {
      setLog(`🎲 ${COLOR_META[color].label} rolled 6 — bonus roll!`);
      nextLocalTurn(true);
    } else {
      setLog(`${COLOR_META[color].label} moved token ${tokenIdx + 1}.`);
      nextLocalTurn(false);
    }
  }, [localActivePlayers, nextLocalTurn, soundOn]);

  const rollLocalDice = useCallback(() => {
    if (isOnline || rolling || rolled || winner) return;
    setRolling(true);
    playSound('dice', soundOn);
    triggerHaptic('dice');
    let ticks = 0;
    const anim = setInterval(() => {
      ticks += 1;
      setDice(1 + Math.floor(Math.random() * 6));
      if (ticks >= 6) {
        clearInterval(anim);
        const finalVal = 1 + Math.floor(Math.random() * 6);
        setDice(finalVal);
        setRolling(false);
        const canMove = getMovableLudoTokens(localCurrentColor, finalVal, tokens);
        if (canMove.length === 0) {
          setLog(`${COLOR_META[localCurrentColor].label} rolled ${finalVal} — no valid moves.`);
          setTimeout(() => nextLocalTurn(false), 650);
        } else {
          setRolled(true);
          setLog(`${COLOR_META[localCurrentColor].label} rolled ${finalVal} — pick a glowing token.`);
        }
      }
    }, 65);
  }, [isOnline, rolling, rolled, winner, soundOn, localCurrentColor, tokens, nextLocalTurn]);

  useEffect(() => {
    if (isOnline || !isAiTurn || rolling) return;
    if (!rolled) {
      aiTimerRef.current = setTimeout(() => rollLocalDice(), 650);
    } else if (movable.length > 0) {
      aiTimerRef.current = setTimeout(() => {
        let best = movable[0];
        let bestScore = -1;
        for (const idx of movable) {
          const cur = tokens[localCurrentColor][idx];
          const tgt = cur === -1 ? 0 : cur + dice;
          let score = tgt;
          if (tgt === 56) score += 200;
          if (cur === -1) score += 120;
          const outer = getLudoOuterIndex(localCurrentColor, tgt);
          if (outer !== null && !LUDO_SAFE_INDICES.has(outer)) {
            for (const other of localActivePlayers) {
              if (other === localCurrentColor) continue;
              if (tokens[other].some((p) => getLudoOuterIndex(other, p) === outer)) score += 300;
            }
          }
          if (score > bestScore) {
            bestScore = score;
            best = idx;
          }
        }
        executeLocalMove(localCurrentColor, best, dice);
      }, 650);
    }
    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    };
  }, [isOnline, isAiTurn, rolling, rolled, movable, rollLocalDice, executeLocalMove, tokens, localCurrentColor, dice, localActivePlayers]);

  function resetLocal(nextMode: GameMode = mode) {
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    if (isOnline) router.push('/arena/ludo');
    setMode(nextMode);
    setTokens(createInitialLudoTokens());
    setTurnIdx(0);
    setDice(6);
    setRolling(false);
    setRolled(false);
    setWinner(null);
    setLog('Roll the dice to start Ludo Royal!');
  }

  const cellTokens = useMemo(() => {
    const map = new Map<string, { color: PlayerColor; idx: number; isMovable: boolean }[]>();
    for (const c of activePlayers) {
      displayTokens[c].forEach((prog, idx) => {
        const [r, col] = getTokenGridPos(c, prog, idx);
        const key = `${r},${col}`;
        const list = map.get(key) ?? [];
        const canClick = isOnline
          ? isMyOnlineTurn && c === myOnlineColor && movable.includes(idx) && !liveBusy
          : c === currentColor && movable.includes(idx) && !isAiTurn;
        list.push({ color: c, idx, isMovable: canClick });
        map.set(key, list);
      });
    }
    return map;
  }, [activePlayers, displayTokens, isOnline, isMyOnlineTurn, myOnlineColor, movable, liveBusy, currentColor, isAiTurn]);

  const outerLookup = useMemo(() => {
    const map = new Map<string, number>();
    OUTER_PATH.forEach(([r, c], idx) => map.set(`${r},${c}`, idx));
    return map;
  }, []);

  const canRoll = isOnline
    ? isMyOnlineTurn && !displayRolled && !displayWinner && !liveBusy
    : !rolling && !rolled && !winner && !isAiTurn;

  const statusHeadline = isOnline
    ? room?.status === 'waiting'
      ? 'Waiting for opponent…'
      : room?.status === 'cancelled'
        ? 'Match cancelled'
        : displayWinner
          ? `👑 ${LUDO_COLOR_LABEL[displayWinner]} Wins!`
          : isMyOnlineTurn
            ? `Your Turn (${COLOR_META[myOnlineColor ?? 'red'].label})`
            : `${COLOR_META[currentColor].label}’s Turn`
    : displayWinner
      ? `👑 ${COLOR_META[displayWinner].label} Wins!`
      : `${COLOR_META[currentColor].label}’s Turn${isAiTurn ? ' (AI)' : ''}`;

  const statusSubtext = isOnline
    ? room?.status === 'waiting'
      ? `Share code ${roomCode} so a friend can join as Gold.`
      : onlineState?.lastEvent ?? 'Roll the dice to begin!'
    : log;

  return (
    <main className="page-main" style={{ display: 'grid', gap: '1.1rem', maxWidth: '680px', marginInline: 'auto' }}>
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
          <button type="button" className={`btn ${!isOnline && mode === 'vs_ai' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '0.28rem 0.6rem', fontSize: '0.76rem' }} onClick={() => resetLocal('vs_ai')}>vs 3 AI</button>
          <button type="button" className={`btn ${!isOnline && mode === 'local_2' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '0.28rem 0.6rem', fontSize: '0.76rem' }} onClick={() => resetLocal('local_2')}>2P Local</button>
          <button type="button" className={`btn ${!isOnline && mode === 'local_4' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '0.28rem 0.6rem', fontSize: '0.76rem' }} onClick={() => resetLocal('local_4')}>4P Local</button>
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
                🔴 {room.host.display_name} vs 🟡 {room.guest?.display_name ?? 'Waiting…'}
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
        <div className="panel panel-pad"><p className="muted" style={{ margin: 0 }}>Joining Ludo room {roomCode}…</p></div>
      ) : (
        <>
          <section className="panel panel-pad" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', border: `1px solid ${COLOR_META[currentColor].glow}` }}>
            <div>
              <span className="eyebrow">
                {isOnline ? `LUDO ROYAL · LIVE MULTIPLAYER${room?.status === 'playing' ? ` · ${turnSeconds}s` : ''}` : 'LUDO ROYAL · 15×15 CLASSIC'}
              </span>
              <h1 className="display" style={{ margin: 0, fontSize: '1.35rem', color: COLOR_META[currentColor].light }}>
                {statusHeadline}
              </h1>
              <p className="muted" style={{ margin: '0.25rem 0 0', fontSize: '0.82rem' }}>{statusSubtext}</p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button
                type="button"
                disabled={!canRoll}
                onClick={() => (isOnline ? void handleOnlineRoll() : rollLocalDice())}
                style={{ background: 'transparent', border: 'none', padding: 0, cursor: canRoll ? 'pointer' : 'not-allowed' }}
                aria-label="Roll dice"
              >
                <DiceFace value={displayDice} rolling={rolling || (isOnline && liveBusy)} />
              </button>
              {displayWinner ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => (isOnline ? void handleRoomAction('rematch') : resetLocal(mode))}
                >
                  {isOnline ? 'Rematch' : 'Play Again'}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!canRoll}
                  onClick={() => (isOnline ? void handleOnlineRoll() : rollLocalDice())}
                >
                  {rolling || liveBusy ? 'Rolling…' : displayRolled ? `Move (${displayDice})` : isOnline && !isMyOnlineTurn ? 'Opponent Turn' : 'Roll Dice'}
                </button>
              )}
            </div>
          </section>

          <section
            aria-label="Ludo Royal board"
            style={{
              width: '100%',
              maxWidth: '580px',
              aspectRatio: '1 / 1',
              marginInline: 'auto',
              padding: '8px',
              borderRadius: '18px',
              background: 'linear-gradient(145deg, #2d1845, #120820)',
              border: '2px solid rgba(250,204,21,0.45)',
              boxShadow: '0 26px 64px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.16)',
              display: 'grid',
              gridTemplateColumns: 'repeat(15, 1fr)',
              gridTemplateRows: 'repeat(15, 1fr)',
              gap: '1.5px',
            }}
          >
            {Array.from({ length: 225 }, (_, i) => {
              const r = Math.floor(i / 15);
              const c = i % 15;
              const key = `${r},${c}`;
              const outerIdx = outerLookup.get(key);
              const isSafe = outerIdx !== undefined && LUDO_SAFE_INDICES.has(outerIdx);
              const here = cellTokens.get(key) ?? [];

              let bg = 'rgba(248, 245, 255, 0.92)';
              let isCenter = false;
              if (r < 6 && c < 6) bg = 'linear-gradient(135deg, #991b1b, #ef4444)';
              else if (r < 6 && c > 8) bg = 'linear-gradient(135deg, #166534, #22c55e)';
              else if (r > 8 && c > 8) bg = 'linear-gradient(135deg, #a16207, #facc15)';
              else if (r > 8 && c < 6) bg = 'linear-gradient(135deg, #1e40af, #3b82f6)';
              else if (r >= 6 && r <= 8 && c >= 6 && c <= 8) {
                isCenter = true;
                bg = 'conic-gradient(from -45deg, #22c55e 0deg 90deg, #facc15 90deg 180deg, #3b82f6 180deg 270deg, #ef4444 270deg 360deg)';
              } else if (r === 7 && c >= 1 && c <= 5) bg = '#ef4444';
              else if (c === 7 && r >= 1 && r <= 5) bg = '#22c55e';
              else if (r === 7 && c >= 9 && c <= 13) bg = '#facc15';
              else if (c === 7 && r >= 9 && r <= 13) bg = '#3b82f6';
              else if (outerIdx === 0) bg = '#fca5a5';
              else if (outerIdx === 13) bg = '#86efac';
              else if (outerIdx === 26) bg = '#fef08a';
              else if (outerIdx === 39) bg = '#93c5fd';

              return (
                <div
                  key={key}
                  style={{
                    position: 'relative',
                    background: bg,
                    borderRadius: isCenter ? '0' : '2px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'visible',
                  }}
                >
                  {isSafe && !here.length && (
                    <span style={{ fontSize: '0.62rem', color: '#3b265a', fontWeight: 900, lineHeight: 1 }} aria-hidden="true">★</span>
                  )}
                  {here.length > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', position: 'relative' }}>
                      {here.map((tok, idx) => {
                        const meta = COLOR_META[tok.color];
                        const offset = here.length > 1 ? (idx - (here.length - 1) / 2) * 5 : 0;
                        return (
                          <button
                            key={`${tok.color}-${tok.idx}`}
                            type="button"
                            disabled={!tok.isMovable}
                            onClick={() => (isOnline ? void handleOnlineMove(tok.idx) : executeLocalMove(tok.color, tok.idx, dice))}
                            aria-label={`${meta.label} token ${tok.idx + 1}`}
                            className={tok.isMovable ? 'ludo-token-movable' : undefined}
                            style={{
                              '--tok-offset': `${offset}px`,
                              position: here.length > 1 ? 'absolute' : 'relative',
                              transform: `translateX(${offset}px) scale(${tok.isMovable ? 1.15 : 1})`,
                              width: '82%',
                              height: '82%',
                              borderRadius: '50%',
                              border: tok.isMovable ? '2px solid #ffffff' : '1.5px solid rgba(255,255,255,0.85)',
                              background: `radial-gradient(circle at 30% 28%, ${meta.light} 0%, ${meta.main} 50%, ${meta.dark} 100%)`,
                              boxShadow: tok.isMovable
                                ? `0 0 14px #ffffff, 0 0 18px ${meta.glow}`
                                : '0 3px 6px rgba(0,0,0,0.45)',
                              cursor: tok.isMovable ? 'pointer' : 'default',
                              padding: 0,
                              zIndex: tok.isMovable ? 20 : 5 + idx,
                              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                            } as CSSProperties}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </>
      )}
    </main>
  );
}
