'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';
type GameMode = 'vs_ai' | 'local_2' | 'local_4';

const COLORS: PlayerColor[] = ['red', 'green', 'yellow', 'blue'];
const COLOR_META: Record<PlayerColor, { label: string; main: string; light: string; dark: string; glow: string }> = {
  red: { label: 'Ruby', main: '#ef4444', light: '#fca5a5', dark: '#991b1b', glow: 'rgba(239,68,68,0.55)' },
  green: { label: 'Emerald', main: '#22c55e', light: '#86efac', dark: '#166534', glow: 'rgba(34,197,94,0.55)' },
  yellow: { label: 'Gold', main: '#facc15', light: '#fef08a', dark: '#a16207', glow: 'rgba(250,204,21,0.6)' },
  blue: { label: 'Sapphire', main: '#3b82f6', light: '#93c5fd', dark: '#1e40af', glow: 'rgba(59,130,246,0.55)' },
};

// Classic 52-square clockwise outer path mapped onto a 15x15 grid [row, col]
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

const START_INDEX: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

const HOME_LANE: Record<PlayerColor, [number, number][]> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

const SAFE_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

// Yard home base token positions [row, col]
const YARD_SPOTS: Record<PlayerColor, [number, number][]> = {
  red: [[2, 2], [2, 3], [3, 2], [3, 3]],
  green: [[2, 11], [2, 12], [3, 11], [3, 12]],
  yellow: [[11, 11], [11, 12], [12, 11], [12, 12]],
  blue: [[11, 2], [11, 3], [12, 2], [12, 3]],
};

// Token progress: -1 = in yard, 0..50 = outer track steps from start, 51..55 = home lane, 56 = finished home!
type TokensState = Record<PlayerColor, number[]>;

function getTokenGridPos(color: PlayerColor, progress: number, tokenIdx: number): [number, number] {
  if (progress === -1) return YARD_SPOTS[color][tokenIdx];
  if (progress >= 56) {
    if (color === 'red') return [7, 6];
    if (color === 'green') return [6, 7];
    if (color === 'yellow') return [7, 8];
    return [8, 7];
  }
  if (progress >= 51) {
    return HOME_LANE[color][progress - 51];
  }
  const outerIdx = (START_INDEX[color] + progress) % 52;
  return OUTER_PATH[outerIdx];
}

function getOuterIndex(color: PlayerColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (START_INDEX[color] + progress) % 52;
}

function createInitialTokens(): TokensState {
  return {
    red: [-1, -1, -1, -1],
    green: [-1, -1, -1, -1],
    yellow: [-1, -1, -1, -1],
    blue: [-1, -1, -1, -1],
  };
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

function DiceFace({ value, rolling }: { value: number; rolling: boolean }) {
  const pips = DICE_PIPS[value] ?? DICE_PIPS[1];
  return (
    <div
      aria-label={`Dice showing ${value}`}
      style={{
        width: '56px',
        height: '56px',
        borderRadius: '14px',
        background: 'linear-gradient(145deg, #fffdf5 0%, #f1e6c8 65%, #d6c391 100%)',
        boxShadow: '0 8px 20px rgba(0,0,0,0.45), inset 0 2px 4px rgba(255,255,255,0.9), inset 0 -3px 6px rgba(120,90,20,0.28)',
        border: '1px solid rgba(250,204,21,0.55)',
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gridTemplateRows: 'repeat(3, 1fr)',
        padding: '8px',
        gap: '2px',
        transform: rolling ? 'rotate(25deg) scale(1.08)' : 'rotate(0deg) scale(1)',
        transition: 'transform 0.14s ease',
      }}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          style={{
            width: '9px',
            height: '9px',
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
    </div>
  );
}

export function LudoClient() {
  const [mode, setMode] = useState<GameMode>('vs_ai');
  const [tokens, setTokens] = useState<TokensState>(() => createInitialTokens());
  const [turnIdx, setTurnIdx] = useState(0);
  const [dice, setDice] = useState(6);
  const [rolling, setRolling] = useState(false);
  const [rolled, setRolled] = useState(false);
  const [winner, setWinner] = useState<PlayerColor | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [log, setLog] = useState('Roll the dice to start Ludo Royal!');
  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activePlayers: PlayerColor[] = useMemo(
    () => (mode === 'local_2' ? ['red', 'yellow'] : COLORS),
    [mode],
  );
  const currentColor = activePlayers[turnIdx % activePlayers.length];
  const isAiTurn = mode === 'vs_ai' && currentColor !== 'red' && !winner;

  const getMovableIndices = useCallback((color: PlayerColor, roll: number, state: TokensState): number[] => {
    const out: number[] = [];
    state[color].forEach((prog, idx) => {
      if (prog === -1 && roll === 6) out.push(idx);
      else if (prog >= 0 && prog < 56 && prog + roll <= 56) out.push(idx);
    });
    return out;
  }, []);

  const movable = useMemo(
    () => (rolled && !winner ? getMovableIndices(currentColor, dice, tokens) : []),
    [rolled, winner, getMovableIndices, currentColor, dice, tokens],
  );

  const nextTurn = useCallback((keepTurn: boolean) => {
    setRolled(false);
    if (!keepTurn) {
      setTurnIdx((prev) => (prev + 1) % activePlayers.length);
    }
  }, [activePlayers.length]);

  const executeMove = useCallback((color: PlayerColor, tokenIdx: number, roll: number) => {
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

      // Capture opponent token if landing on non-safe outer track cell
      const outer = getOuterIndex(color, targetProg);
      if (outer !== null && !SAFE_INDICES.has(outer)) {
        for (const other of activePlayers) {
          if (other === color) continue;
          next[other].forEach((opProg, opIdx) => {
            if (getOuterIndex(other, opProg) === outer) {
              next[other][opIdx] = -1;
              captured = true;
            }
          });
        }
      }

      if (next[color].every((p) => p === 56)) {
        won = true;
      }
      return next;
    });

    if (won) {
      setWinner(color);
      setRolled(false);
      setLog(`👑 ${COLOR_META[color].label} wins Ludo Royal!`);
      playSound('win', soundOn);
      return;
    }

    if (captured) {
      playSound('cut', soundOn);
      setLog(`💥 ${COLOR_META[color].label} captured a token! Roll again.`);
      nextTurn(true);
      return;
    }

    if (reachedHome) {
      playSound('win', soundOn);
      setLog(`🏠 ${COLOR_META[color].label} brought a token home! Roll again.`);
      nextTurn(true);
      return;
    }

    playSound('move', soundOn);
    if (roll === 6) {
      setLog(`🎲 ${COLOR_META[color].label} rolled 6 — bonus roll!`);
      nextTurn(true);
    } else {
      setLog(`${COLOR_META[color].label} moved token ${tokenIdx + 1}.`);
      nextTurn(false);
    }
  }, [activePlayers, nextTurn, soundOn]);

  const rollDice = useCallback(() => {
    if (rolling || rolled || winner) return;
    setRolling(true);
    playSound('dice', soundOn);
    let ticks = 0;
    const anim = setInterval(() => {
      ticks += 1;
      setDice(1 + Math.floor(Math.random() * 6));
      if (ticks >= 6) {
        clearInterval(anim);
        const finalVal = 1 + Math.floor(Math.random() * 6);
        setDice(finalVal);
        setRolling(false);
        const canMove = getMovableIndices(currentColor, finalVal, tokens);
        if (canMove.length === 0) {
          setLog(`${COLOR_META[currentColor].label} rolled ${finalVal} — no valid moves.`);
          setTimeout(() => nextTurn(false), 650);
        } else {
          setRolled(true);
          setLog(`${COLOR_META[currentColor].label} rolled ${finalVal} — pick a glowing token.`);
        }
      }
    }, 65);
  }, [rolling, rolled, winner, soundOn, getMovableIndices, currentColor, tokens, nextTurn]);

  // Smart AI auto-play
  useEffect(() => {
    if (!isAiTurn || rolling) return;
    if (!rolled) {
      aiTimerRef.current = setTimeout(() => rollDice(), 650);
    } else if (movable.length > 0) {
      aiTimerRef.current = setTimeout(() => {
        // AI prefers: 1) capture, 2) finish home, 3) unlock yard, 4) advance furthest
        let best = movable[0];
        let bestScore = -1;
        for (const idx of movable) {
          const cur = tokens[currentColor][idx];
          const tgt = cur === -1 ? 0 : cur + dice;
          let score = tgt;
          if (tgt === 56) score += 200;
          if (cur === -1) score += 120;
          const outer = getOuterIndex(currentColor, tgt);
          if (outer !== null && !SAFE_INDICES.has(outer)) {
            for (const other of activePlayers) {
              if (other === currentColor) continue;
              if (tokens[other].some((p) => getOuterIndex(other, p) === outer)) score += 300;
            }
          }
          if (score > bestScore) {
            bestScore = score;
            best = idx;
          }
        }
        executeMove(currentColor, best, dice);
      }, 650);
    }
    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    };
  }, [isAiTurn, rolling, rolled, movable, rollDice, executeMove, tokens, currentColor, dice, activePlayers]);

  function resetGame(nextMode: GameMode = mode) {
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    setMode(nextMode);
    setTokens(createInitialTokens());
    setTurnIdx(0);
    setDice(6);
    setRolling(false);
    setRolled(false);
    setWinner(null);
    setLog('Roll the dice to start Ludo Royal!');
  }

  // Build lookup of tokens per cell [row,col]
  const cellTokens = useMemo(() => {
    const map = new Map<string, { color: PlayerColor; idx: number; isMovable: boolean }[]>();
    for (const c of activePlayers) {
      tokens[c].forEach((prog, idx) => {
        const [r, col] = getTokenGridPos(c, prog, idx);
        const key = `${r},${col}`;
        const list = map.get(key) ?? [];
        list.push({ color: c, idx, isMovable: c === currentColor && movable.includes(idx) && !isAiTurn });
        map.set(key, list);
      });
    }
    return map;
  }, [activePlayers, tokens, currentColor, movable, isAiTurn]);

  const outerLookup = useMemo(() => {
    const map = new Map<string, number>();
    OUTER_PATH.forEach(([r, c], idx) => map.set(`${r},${c}`, idx));
    return map;
  }, []);

  return (
    <main className="page-main" style={{ display: 'grid', gap: '1.1rem', maxWidth: '680px', marginInline: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <Link href="/arena" className="text-action">← Back to Arena</Link>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button type="button" className={`btn ${mode === 'vs_ai' ? 'btn-primary' : 'btn-secondary'}`} style={{ padding: '0.28rem 0.65rem', fontSize: '0.76rem' }} onClick={() => resetGame('vs_ai')}>vs 3 AI</button>
          <button type="button" className={`btn ${mode === 'local_2' ? 'btn-primary' : 'btn-secondary'}`} style={{ padding: '0.28rem 0.65rem', fontSize: '0.76rem' }} onClick={() => resetGame('local_2')}>2P Local</button>
          <button type="button" className={`btn ${mode === 'local_4' ? 'btn-primary' : 'btn-secondary'}`} style={{ padding: '0.28rem 0.65rem', fontSize: '0.76rem' }} onClick={() => resetGame('local_4')}>4P Local</button>
          <button type="button" className="btn btn-ghost" style={{ padding: '0.28rem 0.6rem', fontSize: '0.76rem' }} onClick={() => setSoundOn((v) => !v)}>{soundOn ? '🔊' : '🔇'}</button>
        </div>
      </div>

      <section className="panel panel-pad" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', border: `1px solid ${COLOR_META[currentColor].glow}` }}>
        <div>
          <span className="eyebrow">LUDO ROYAL · 15×15 CLASSIC</span>
          <h1 className="display" style={{ margin: 0, fontSize: '1.35rem', color: COLOR_META[currentColor].light }}>
            {winner ? `👑 ${COLOR_META[winner].label} Wins!` : `${COLOR_META[currentColor].label}’s Turn${isAiTurn ? ' (AI)' : ''}`}
          </h1>
          <p className="muted" style={{ margin: '0.25rem 0 0', fontSize: '0.82rem' }}>{log}</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            disabled={rolling || rolled || Boolean(winner) || isAiTurn}
            onClick={rollDice}
            style={{ background: 'transparent', border: 'none', padding: 0, cursor: rolling || rolled || winner || isAiTurn ? 'not-allowed' : 'pointer' }}
            aria-label="Roll dice"
          >
            <DiceFace value={dice} rolling={rolling} />
          </button>
          {winner ? (
            <button type="button" className="btn btn-primary" onClick={() => resetGame(mode)}>Play Again</button>
          ) : (
            <button type="button" className="btn btn-primary" disabled={rolling || rolled || isAiTurn} onClick={rollDice}>
              {rolling ? 'Rolling…' : rolled ? `Move (${dice})` : 'Roll Dice'}
            </button>
          )}
        </div>
      </section>

      {/* Luxury 15x15 Ludo Board */}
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
          const isSafe = outerIdx !== undefined && SAFE_INDICES.has(outerIdx);
          const here = cellTokens.get(key) ?? [];

          // Determine luxury tile surface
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
                        onClick={() => executeMove(tok.color, tok.idx, dice)}
                        aria-label={`${meta.label} token ${tok.idx + 1}`}
                        style={{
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
                        }}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </main>
  );
}
