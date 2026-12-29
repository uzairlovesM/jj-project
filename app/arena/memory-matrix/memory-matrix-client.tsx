'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { NexoraIcon } from '@/components/ui/nexora-icon';

type Mode = 'classic' | 'blitz' | 'zen';
type Phase = 'idle' | 'showing' | 'input' | 'clear' | 'gameover';

const BEST_KEY = 'nexora:arena:memory-matrix:best';

function gridSizeForLevel(level: number) {
  if (level <= 2) return 3;
  if (level <= 5) return 4;
  if (level <= 8) return 5;
  return 6;
}

function sequenceLengthForLevel(level: number, mode: Mode) {
  const base = mode === 'blitz' ? 3 : 2;
  return Math.min(18, base + level);
}

function stepMsFor(mode: Mode) {
  if (mode === 'blitz') return 380;
  if (mode === 'zen') return 720;
  return 540;
}

export function MemoryMatrixClient() {
  const [mode, setMode] = useState<Mode>('classic');
  const [phase, setPhase] = useState<Phase>('idle');
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lives, setLives] = useState(3);
  const [pattern, setPattern] = useState<number[]>([]);
  const [entered, setEntered] = useState<number[]>([]);
  const [litTile, setLitTile] = useState<number | null>(null);
  const [wrongTile, setWrongTile] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const timersRef = useRef<number[]>([]);
  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(BEST_KEY) || '0');
      if (Number.isFinite(saved) && saved > 0) setBestScore(saved);
    } catch {
      // ignore storage errors
    }
    return clearTimers;
  }, [clearTimers]);

  const saveBest = useCallback((next: number) => {
    setBestScore((prev) => {
      if (next <= prev) return prev;
      try {
        window.localStorage.setItem(BEST_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const playRound = useCallback(
    (targetLevel: number, targetMode: Mode) => {
      clearTimers();
      const size = gridSizeForLevel(targetLevel);
      const totalTiles = size * size;
      const len = sequenceLengthForLevel(targetLevel, targetMode);
      const nextPattern: number[] = [];
      for (let i = 0; i < len; i += 1) {
        let pick = Math.floor(Math.random() * totalTiles);
        if (i > 0 && pick === nextPattern[i - 1]) {
          pick = (pick + 1) % totalTiles;
        }
        nextPattern.push(pick);
      }

      setPattern(nextPattern);
      setEntered([]);
      setWrongTile(null);
      setLitTile(null);
      setPhase('showing');

      const step = stepMsFor(targetMode);
      nextPattern.forEach((tileIndex, idx) => {
        const showAt = 450 + idx * step;
        const hideAt = showAt + Math.round(step * 0.65);
        timersRef.current.push(window.setTimeout(() => setLitTile(tileIndex), showAt));
        timersRef.current.push(window.setTimeout(() => setLitTile(null), hideAt));
      });
      timersRef.current.push(
        window.setTimeout(() => {
          setLitTile(null);
          setPhase('input');
        }, 480 + nextPattern.length * step),
      );
    },
    [clearTimers],
  );

  function startGame(nextMode: Mode = mode) {
    setMode(nextMode);
    setLevel(1);
    setScore(0);
    setStreak(0);
    setLives(nextMode === 'zen' ? 5 : 3);
    playRound(1, nextMode);
  }

  function handleTileTap(index: number) {
    if (phase !== 'input') return;
    const expected = pattern[entered.length];
    if (index === expected) {
      const nextEntered = [...entered, index];
      setEntered(nextEntered);
      setLitTile(index);
      timersRef.current.push(window.setTimeout(() => setLitTile((cur) => (cur === index ? null : cur)), 180));

      if (nextEntered.length === pattern.length) {
        const mult = mode === 'blitz' ? 1.5 : mode === 'zen' ? 0.8 : 1;
        const nextStreak = streak + 1;
        const gained = Math.round((pattern.length * 25 + nextStreak * 15) * mult);
        const nextScore = score + gained;
        setScore(nextScore);
        setStreak(nextStreak);
        saveBest(nextScore);
        setPhase('clear');
        timersRef.current.push(
          window.setTimeout(() => {
            const nextLevel = level + 1;
            setLevel(nextLevel);
            playRound(nextLevel, mode);
          }, 850),
        );
      }
    } else {
      setWrongTile(index);
      setStreak(0);
      const nextLives = lives - 1;
      setLives(nextLives);
      if (nextLives <= 0) {
        setPhase('gameover');
        saveBest(score);
      } else {
        setPhase('showing');
        timersRef.current.push(window.setTimeout(() => playRound(level, mode), 900));
      }
    }
  }

  async function shareResult() {
    const text = `Nexora Memory Matrix (${mode.toUpperCase()}) · Level ${level} · Score ${score.toLocaleString()} · Best ${bestScore.toLocaleString()}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  }

  const size = gridSizeForLevel(level);
  const totalTiles = size * size;
  const lastEntered = entered[entered.length - 1];

  return (
    <main className="page-main nx-enter" style={{ display: 'grid', gap: '1.25rem', maxWidth: 760 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <Link href="/arena" className="btn btn-ghost" style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}>
          ← Arena Hub
        </Link>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['classic', 'blitz', 'zen'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={mode === m ? 'btn btn-primary' : 'btn btn-secondary'}
              style={{ minHeight: 32, padding: '0 11px', fontSize: 12, textTransform: 'capitalize' }}
              onClick={() => startGame(m)}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <section className="panel panel-pad nx-glow-frame" style={{ display: 'grid', gap: '1.25rem' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span className="eyebrow">NEXORA ARENA · PATTERN PRECISION</span>
            <h1 className="display" style={{ margin: '4px 0 0', fontSize: 'clamp(1.6rem, 4vw, 2.2rem)' }}>
              Memory Matrix
            </h1>
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13 }}>
            <div><span className="subtle" style={{ display: 'block', fontSize: 10 }}>SCORE</span><strong style={{ color: '#facc15', fontSize: 18 }}>{score.toLocaleString()}</strong></div>
            <div><span className="subtle" style={{ display: 'block', fontSize: 10 }}>BEST</span><strong style={{ color: '#c084fc', fontSize: 18 }}>{bestScore.toLocaleString()}</strong></div>
            <div><span className="subtle" style={{ display: 'block', fontSize: 10 }}>LEVEL</span><strong style={{ fontSize: 18 }}>{level}</strong></div>
            <div><span className="subtle" style={{ display: 'block', fontSize: 10 }}>SHIELDS</span><strong style={{ color: '#4ade80', fontSize: 18 }}>{lives}</strong></div>
          </div>
        </header>

        <div style={{ textAlign: 'center', minHeight: 28, fontSize: 14, fontWeight: 600 }}>
          {phase === 'idle' && <span className="muted">Watch the golden sequence, then tap the tiles in exact order.</span>}
          {phase === 'showing' && <span style={{ color: '#fde047' }}>Memorize the sequence ({pattern.length} tiles)…</span>}
          {phase === 'input' && <span style={{ color: '#4ade80' }}>Your turn · {entered.length}/{pattern.length}</span>}
          {phase === 'clear' && <span style={{ color: '#facc15' }}>Level {level} cleared! Streak ×{streak}</span>}
          {phase === 'gameover' && <span style={{ color: '#f87171' }}>Run over · Reached Level {level}</span>}
        </div>

        <div
          className="nx-matrix-grid"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
          role="group"
          aria-label={`${size} by ${size} memory matrix`}
        >
          {Array.from({ length: totalTiles }).map((_, idx) => {
            const isLit = litTile === idx && phase === 'showing';
            const isCorrect = phase === 'input' && idx === lastEntered && wrongTile !== idx;
            const isClearGlow = phase === 'clear' && pattern.includes(idx);
            const isWrong = wrongTile === idx;
            return (
              <button
                key={idx}
                type="button"
                aria-label={`Tile ${idx + 1}`}
                disabled={phase !== 'input'}
                onClick={() => handleTileTap(idx)}
                className={`nx-matrix-tile${isLit || isClearGlow ? ' is-lit nx-matrix-tile-lit' : ''}${isCorrect ? ' is-correct' : ''}${isWrong ? ' is-wrong' : ''}`}
              />
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
          {(phase === 'idle' || phase === 'gameover') && (
            <button type="button" className="btn btn-primary" onClick={() => startGame(mode)}>
              <NexoraIcon name="play" size={16} /> {phase === 'idle' ? 'Start Matrix' : 'Play Again'}
            </button>
          )}
          {phase === 'gameover' && (
            <button type="button" className="btn btn-secondary" onClick={() => void shareResult()}>
              <NexoraIcon name="share" size={16} /> {copied ? 'Copied!' : 'Copy Score'}
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
