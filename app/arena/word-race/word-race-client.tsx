'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { LetterStatus } from '@/lib/arena/word-race';

type LeaderboardRow = {
  rank: number;
  attempts: number;
  durationMs: number;
  isMe: boolean;
  player: { display_name: string; username: string };
};

type GameState = {
  guesses: string[];
  evaluations: LetterStatus[][];
  attempts: number;
  solved: boolean;
  finished: boolean;
  durationMs: number;
  revealWord: string | null;
  shareGrid: string;
};

const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'DEL'],
];

function formatDuration(ms: number) {
  const sec = Math.max(1, Math.round(ms / 1000));
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
}

function getCountdownToMidnightUtc() {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const diff = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, '0');
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const s = String(diff % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function WordRaceClient() {
  const [dayKey, setDayKey] = useState('');
  const [state, setState] = useState<GameState>({
    guesses: [],
    evaluations: [],
    attempts: 0,
    solved: false,
    finished: false,
    durationMs: 0,
    revealWord: null,
    shareGrid: '',
  });
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [countdown, setCountdown] = useState(getCountdownToMidnightUtc());

  const loadGame = useCallback(async () => {
    try {
      const res = await fetch('/api/arena/word-race', { cache: 'no-store' });
      if (res.status === 401) {
        setSignedOut(true);
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (res.ok) {
        setDayKey(data.dayKey || '');
        if (data.state) setState(data.state);
        setLeaderboard(Array.isArray(data.leaderboard) ? data.leaderboard : []);
      }
    } catch {
      setError('Could not load today’s Word Race.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGame();
    const t = setInterval(() => setCountdown(getCountdownToMidnightUtc()), 1000);
    return () => clearInterval(t);
  }, [loadGame]);

  const submitGuess = useCallback(async () => {
    if (submitting || state.finished) return;
    if (currentGuess.length !== 5) {
      setError('Enter 5 letters before submitting.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/arena/word-race', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guess: currentGuess }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit guess.');
        return;
      }
      setState({
        guesses: data.guesses,
        evaluations: data.evaluations,
        attempts: data.attempts,
        solved: data.solved,
        finished: data.finished,
        durationMs: data.durationMs,
        revealWord: data.revealWord,
        shareGrid: data.shareGrid,
      });
      setCurrentGuess('');
      if (data.finished) void loadGame();
    } catch {
      setError('Connection error while checking guess.');
    } finally {
      setSubmitting(false);
    }
  }, [submitting, state.finished, currentGuess, loadGame]);

  const handleKey = useCallback((key: string) => {
    if (state.finished || submitting) return;
    setError('');
    if (key === 'ENTER') {
      void submitGuess();
      return;
    }
    if (key === 'DEL' || key === 'BACKSPACE') {
      setCurrentGuess((prev) => prev.slice(0, -1));
      return;
    }
    if (/^[A-Z]$/.test(key) && currentGuess.length < 5) {
      setCurrentGuess((prev) => prev + key);
    }
  }, [state.finished, submitting, currentGuess.length, submitGuess]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toUpperCase();
      if (key === 'ENTER' || key === 'BACKSPACE' || /^[A-Z]$/.test(key)) {
        handleKey(key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKey]);

  const keyStates = useMemo(() => {
    const map = new Map<string, LetterStatus>();
    const rank = { absent: 1, present: 2, correct: 3 };
    state.guesses.forEach((guess, rIdx) => {
      const evalRow = state.evaluations[rIdx] ?? [];
      for (let i = 0; i < guess.length; i += 1) {
        const ch = guess[i];
        const status = evalRow[i];
        if (!status) continue;
        const prev = map.get(ch);
        if (!prev || rank[status] > rank[prev]) map.set(ch, status);
      }
    });
    return map;
  }, [state.guesses, state.evaluations]);

  async function shareResult() {
    const text = `Nexora Daily Word Race (${dayKey})\n${state.solved ? `${state.attempts}/6 in ${formatDuration(state.durationMs)}` : 'X/6'}\n\n${state.shareGrid}\n\nPlay: ${window.location.origin}/arena/word-race`;
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Result grid copied! Paste on WhatsApp to challenge friends.');
    } catch {
      setNotice('Share ready!');
    }
  }

  return (
    <main className="page-main" style={{ display: 'grid', gap: '1.25rem', maxWidth: '640px', marginInline: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link href="/arena" className="text-action">← Back to Arena</Link>
        <span style={{ fontSize: '0.78rem', color: 'var(--ink-300)' }}>Next word in {countdown}</span>
      </div>

      <section className="panel panel-pad" style={{ textAlign: 'center', display: 'grid', gap: '0.35rem' }}>
        <span className="eyebrow">DAILY WORD RACE · {dayKey || 'TODAY'}</span>
        <h1 className="display" style={{ margin: 0, fontSize: '1.55rem' }}>Guess the 5-letter word.</h1>
        <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
          Gold = right spot · Violet = wrong spot · Slate = not in word
        </p>
      </section>

      {signedOut ? (
        <section className="panel panel-pad" style={{ textAlign: 'center' }}>
          <p className="muted">Sign in to play today’s Word Race and appear on the live leaderboard.</p>
          <Link href="/login?next=/arena/word-race" className="btn btn-primary">Sign in to play</Link>
        </section>
      ) : loading ? (
        <p className="muted" style={{ textAlign: 'center' }}>Loading today’s puzzle…</p>
      ) : (
        <>
          {/* 6x5 Tile Board */}
          <div style={{ display: 'grid', gap: '0.45rem', maxWidth: '340px', width: '100%', marginInline: 'auto' }}>
            {Array.from({ length: 6 }, (_, rIdx) => {
              const submitted = rIdx < state.guesses.length;
              const isCurrent = rIdx === state.guesses.length && !state.finished;
              const word = submitted ? state.guesses[rIdx] : isCurrent ? currentGuess : '';
              const evalRow = submitted ? (state.evaluations[rIdx] ?? []) : [];

              return (
                <div key={rIdx} style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.45rem' }}>
                  {Array.from({ length: 5 }, (_, cIdx) => {
                    const ch = word[cIdx] || '';
                    const st = evalRow[cIdx];
                    const bg =
                      st === 'correct'
                        ? 'linear-gradient(145deg, #facc15, #ca8a04)'
                        : st === 'present'
                          ? 'linear-gradient(145deg, #a855f7, #6b21a8)'
                          : st === 'absent'
                            ? 'rgba(51,43,66,0.9)'
                            : ch
                              ? 'rgba(255,255,255,0.09)'
                              : 'rgba(255,255,255,0.03)';
                    const color = st === 'correct' ? '#13091f' : '#ffffff';

                    return (
                      <div
                        key={cIdx}
                        style={{
                          aspectRatio: '1 / 1',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: '10px',
                          fontWeight: 800,
                          fontSize: '1.35rem',
                          background: bg,
                          color,
                          border: st
                            ? '1px solid rgba(255,255,255,0.22)'
                            : ch
                              ? '1px solid rgba(250,204,21,0.55)'
                              : '1px solid rgba(255,255,255,0.1)',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        {ch}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {error && <p className="field-error" role="alert" style={{ textAlign: 'center', margin: 0 }}>{error}</p>}
          {notice && <p className="success" role="status" style={{ textAlign: 'center', margin: 0 }}>{notice}</p>}

          {state.finished ? (
            <section className="panel panel-pad" style={{ textAlign: 'center', display: 'grid', gap: '0.65rem', border: '1px solid rgba(250,204,21,0.3)' }}>
              <h2 className="display" style={{ margin: 0 }}>
                {state.solved ? `🏆 Solved in ${state.attempts}/6 (${formatDuration(state.durationMs)})` : `Word was: ${state.revealWord ?? '—'}`}
              </h2>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary" onClick={() => void shareResult()}>
                  Share Result Grid
                </button>
                <Link href="/arena" className="btn btn-secondary">Back to Arena</Link>
              </div>
            </section>
          ) : (
            /* On-Screen Touch Keyboard */
            <div style={{ display: 'grid', gap: '0.4rem', maxWidth: '520px', width: '100%', marginInline: 'auto' }}>
              {KEY_ROWS.map((row, rIdx) => (
                <div key={rIdx} style={{ display: 'flex', justifyContent: 'center', gap: '0.3rem' }}>
                  {row.map((key) => {
                    const st = keyStates.get(key);
                    const isWide = key === 'ENTER' || key === 'DEL';
                    const bg =
                      st === 'correct'
                        ? '#facc15'
                        : st === 'present'
                          ? '#9333ea'
                          : st === 'absent'
                            ? 'rgba(40,32,54,0.85)'
                            : 'rgba(255,255,255,0.11)';
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={submitting}
                        onClick={() => handleKey(key)}
                        style={{
                          flex: isWide ? '1.6' : '1',
                          height: '46px',
                          borderRadius: '8px',
                          border: 'none',
                          background: bg,
                          color: st === 'correct' ? '#13091f' : '#ffffff',
                          fontWeight: 700,
                          fontSize: isWide ? '0.72rem' : '0.88rem',
                          cursor: 'pointer',
                        }}
                      >
                        {key === 'DEL' ? '⌫' : key}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {/* Live Daily Leaderboard */}
          <section className="panel panel-pad" style={{ display: 'grid', gap: '0.6rem' }}>
            <span className="eyebrow">TODAY’S TOP SOLVERS</span>
            {leaderboard.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>Be the first to solve today’s word!</p>
            ) : (
              <div style={{ display: 'grid', gap: '0.4rem' }}>
                {leaderboard.map((row) => (
                  <div
                    key={row.rank}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.55rem 0.75rem',
                      borderRadius: '10px',
                      background: row.isMe ? 'rgba(250,204,21,0.12)' : 'rgba(255,255,255,0.04)',
                      border: row.isMe ? '1px solid rgba(250,204,21,0.35)' : '1px solid rgba(255,255,255,0.06)',
                      fontSize: '0.86rem',
                    }}
                  >
                    <span>
                      <strong style={{ color: '#facc15', marginRight: '0.5rem' }}>#{row.rank}</strong>
                      {row.player.display_name}
                    </span>
                    <span style={{ color: 'var(--ink-300)' }}>
                      {row.attempts}/6 · {formatDuration(row.durationMs)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
