'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { NexoraIcon } from '@/components/ui/nexora-icon';

type OrbKind = 'gold' | 'prism' | 'decoy';
type Orb = {
  id: number;
  x: number;
  y: number;
  size: number;
  kind: OrbKind;
  lifeMs: number;
  spawnedAt: number;
};

const ROUND_SECONDS = 30;
const BEST_KEY = 'nexora:arena:reflex-orb:best';

export function ReflexOrbClient() {
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [peakCombo, setPeakCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [avgMs, setAvgMs] = useState<number | null>(null);
  const [orbs, setOrbs] = useState<Orb[]>([]);
  const [copied, setCopied] = useState(false);

  const nextIdRef = useRef(1);
  const reactionSumRef = useRef(0);
  const reactionCountRef = useRef(0);
  const spawnTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(BEST_KEY) || '0');
      if (Number.isFinite(saved) && saved > 0) setBestScore(saved);
    } catch {
      // ignore storage errors
    }
    return () => {
      if (spawnTimerRef.current !== null) window.clearInterval(spawnTimerRef.current);
      if (tickTimerRef.current !== null) window.clearInterval(tickTimerRef.current);
    };
  }, []);

  const stopLoops = useCallback(() => {
    if (spawnTimerRef.current !== null) {
      window.clearInterval(spawnTimerRef.current);
      spawnTimerRef.current = null;
    }
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
  }, []);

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

  const spawnOrb = useCallback(() => {
    const roll = Math.random();
    const kind: OrbKind = roll < 0.17 ? 'decoy' : roll < 0.34 ? 'prism' : 'gold';
    const lifeMs = kind === 'prism' ? 1450 : kind === 'decoy' ? 2100 : 1850;
    const size = kind === 'prism' ? 48 : kind === 'decoy' ? 54 : 58;
    const id = nextIdRef.current++;
    const now = performance.now();
    const orb: Orb = {
      id,
      x: 12 + Math.random() * 76,
      y: 16 + Math.random() * 68,
      size,
      kind,
      lifeMs,
      spawnedAt: now,
    };

    setOrbs((prev) => [...prev.filter((o) => now - o.spawnedAt < o.lifeMs), orb].slice(-5));
    window.setTimeout(() => {
      setOrbs((prev) => prev.filter((o) => o.id !== id));
    }, lifeMs);
  }, []);

  function startRound() {
    stopLoops();
    reactionSumRef.current = 0;
    reactionCountRef.current = 0;
    setRunning(true);
    setFinished(false);
    setTimeLeft(ROUND_SECONDS);
    setScore(0);
    setCombo(0);
    setPeakCombo(0);
    setHits(0);
    setMisses(0);
    setAvgMs(null);
    setOrbs([]);

    spawnOrb();
    spawnTimerRef.current = window.setInterval(spawnOrb, 680);
    tickTimerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          stopLoops();
          setRunning(false);
          setFinished(true);
          setOrbs([]);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  useEffect(() => {
    if (finished) saveBest(score);
  }, [finished, saveBest, score]);

  function handleOrbClick(orb: Orb) {
    if (!running) return;
    setOrbs((prev) => prev.filter((o) => o.id !== orb.id));

    if (orb.kind === 'decoy') {
      setCombo(0);
      setMisses((m) => m + 1);
      setScore((s) => Math.max(0, s - 25));
      return;
    }

    const elapsed = Math.round(performance.now() - orb.spawnedAt);
    reactionSumRef.current += elapsed;
    reactionCountRef.current += 1;
    setAvgMs(Math.round(reactionSumRef.current / reactionCountRef.current));

    const nextCombo = combo + 1;
    setCombo(nextCombo);
    setPeakCombo((p) => Math.max(p, nextCombo));
    setHits((h) => h + 1);

    const bonus = orb.kind === 'prism' ? 25 : 10;
    setScore((s) => s + bonus * Math.min(8, nextCombo));
    if (orb.kind === 'prism') {
      setTimeLeft((t) => Math.min(ROUND_SECONDS + 5, t + 1));
    }
  }

  function handleArenaMiss() {
    if (!running) return;
    setCombo(0);
    setMisses((m) => m + 1);
  }

  async function shareResult() {
    const accuracy = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 0;
    const text = `Nexora Reflex Orb · Score ${score.toLocaleString()} · Peak Combo ×${peakCombo} · Avg ${avgMs ?? 0}ms · ${accuracy}% acc`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  }

  const accuracy = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 100;

  return (
    <main className="page-main nx-enter" style={{ display: 'grid', gap: '1.25rem', maxWidth: 820 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <Link href="/arena" className="btn btn-ghost" style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}>
          ← Arena Hub
        </Link>
        <div style={{ fontSize: 12, color: 'var(--ink-300)' }}>
          <span style={{ color: '#facc15' }}>● Gold</span> ·{' '}
          <span style={{ color: '#c084fc' }}>● Prism (+1s)</span> ·{' '}
          <span style={{ color: '#f87171' }}>● Decoy (-25)</span>
        </div>
      </div>

      <section className="panel panel-pad nx-glow-frame" style={{ display: 'grid', gap: '1rem' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span className="eyebrow">NEXORA ARENA · SPEED &amp; PRECISION</span>
            <h1 className="display" style={{ margin: '4px 0 0', fontSize: 'clamp(1.6rem, 4vw, 2.2rem)' }}>
              Reflex Orb
            </h1>
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13 }}>
            <div><span className="subtle" style={{ display: 'block', fontSize: 10 }}>TIME</span><strong style={{ color: timeLeft <= 5 && running ? '#f87171' : '#fff', fontSize: 18 }}>{timeLeft}s</strong></div>
            <div><span className="subtle" style={{ display: 'block', fontSize: 10 }}>SCORE</span><strong style={{ color: '#facc15', fontSize: 18 }}>{score.toLocaleString()}</strong></div>
            <div><span className="subtle" style={{ display: 'block', fontSize: 10 }}>COMBO</span><strong style={{ color: '#c084fc', fontSize: 18 }}>×{combo}</strong></div>
            <div><span className="subtle" style={{ display: 'block', fontSize: 10 }}>AVG</span><strong style={{ fontSize: 18 }}>{avgMs !== null ? `${avgMs}ms` : '—'}</strong></div>
          </div>
        </header>

        <div
          className="nx-reflex-arena"
          onClick={handleArenaMiss}
          role="application"
          aria-label="Reflex Orb game field"
        >
          {orbs.map((orb) => (
            <button
              key={orb.id}
              type="button"
              aria-label={`${orb.kind} orb`}
              className={`nx-orb nx-orb-enter is-${orb.kind}`}
              onClick={(e) => {
                e.stopPropagation();
                handleOrbClick(orb);
              }}
              style={{
                left: `${orb.x}%`,
                top: `${orb.y}%`,
                width: orb.size,
                height: orb.size,
                ['--orb-life' as string]: `${orb.lifeMs}ms`,
              } as CSSProperties}
            >
              <span
                aria-hidden="true"
                className="nx-orb-ring"
                style={{
                  position: 'absolute',
                  inset: -6,
                  borderRadius: '50%',
                  border: '2px solid rgba(255,255,255,.55)',
                  pointerEvents: 'none',
                }}
              />
              {orb.kind === 'prism' ? '+1s' : orb.kind === 'decoy' ? '✕' : '+'}
            </button>
          ))}

          {!running && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(10, 6, 20, 0.78)',
                backdropFilter: 'blur(6px)',
                display: 'grid',
                placeItems: 'center',
                textAlign: 'center',
                padding: 20,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'grid', gap: 12, maxWidth: 360 }}>
                <h2 className="display" style={{ margin: 0, fontSize: 26 }}>
                  {finished ? `Final Score: ${score.toLocaleString()}` : 'Ready to test your reflexes?'}
                </h2>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  {finished
                    ? `Best ${bestScore.toLocaleString()} · Peak Combo ×${peakCombo} · ${accuracy}% accuracy · ${avgMs ?? 0}ms avg`
                    : 'Tap Gold & Prism orbs before they shrink. Avoid red Shadow Decoys!'}
                </p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary" onClick={startRound}>
                    <NexoraIcon name="bolt" size={16} /> {finished ? 'Instant Rematch' : 'Start 30s Run'}
                  </button>
                  {finished && (
                    <button type="button" className="btn btn-secondary" onClick={() => void shareResult()}>
                      <NexoraIcon name="share" size={16} /> {copied ? 'Copied!' : 'Copy Score'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
