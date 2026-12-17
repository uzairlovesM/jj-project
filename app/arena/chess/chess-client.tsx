'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';

type ChessMode = 'ai' | 'local';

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
  const gameRef = useRef(new Chess());
  const [fen, setFen] = useState(gameRef.current.fen());
  const [mode, setMode] = useState<ChessMode>('ai');
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [soundOn, setSoundOn] = useState(true);
  const [thinking, setThinking] = useState(false);

  const game = gameRef.current;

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
      // Smart tactical pick: prefer checkmates, high-value captures, checks, and center squares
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
        setFen(chess.fen());
      }
      setThinking(false);
    }, 350);
  }

  function onPieceDrop({ sourceSquare, targetSquare }: { sourceSquare: string; targetSquare: string | null }): boolean {
    if (!targetSquare || thinking) return false;
    const chess = gameRef.current;
    if (chess.isGameOver()) return false;
    if (mode === 'ai' && chess.turn() !== 'w') return false;

    try {
      const move = chess.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: 'q',
      });
      if (!move) return false;
      playChessSound(chess.inCheck() ? 'check' : move.captured ? 'capture' : 'move', soundOn);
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
    setMode(nextMode);
    gameRef.current = new Chess();
    setFen(gameRef.current.fen());
    setThinking(false);
  }

  function undo() {
    const chess = gameRef.current;
    chess.undo();
    if (mode === 'ai' && chess.turn() === 'b') chess.undo();
    setFen(chess.fen());
  }

  const statusText = useMemo(() => {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) return `👑 Checkmate! ${chess.turn() === 'w' ? 'Black' : 'White'} wins!`;
    if (chess.isDraw() || chess.isStalemate()) return '🤝 Draw!';
    if (thinking) return 'AI is calculating…';
    if (chess.inCheck()) return `⚠️ Check! ${chess.turn() === 'w' ? 'White' : 'Black'} to move`;
    return chess.turn() === 'w' ? 'White to move' : 'Black to move';
  }, [fen, thinking]);

  const history = useMemo(() => game.history(), [fen, game]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="page-main" style={{ display: 'grid', gap: '1.1rem', maxWidth: '720px', marginInline: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <Link href="/arena" className="text-action">← Back to Arena</Link>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button type="button" className={`btn ${mode === 'ai' ? 'btn-primary' : 'btn-secondary'}`} style={{ padding: '0.28rem 0.65rem', fontSize: '0.76rem' }} onClick={() => reset('ai')}>vs Smart AI</button>
          <button type="button" className={`btn ${mode === 'local' ? 'btn-primary' : 'btn-secondary'}`} style={{ padding: '0.28rem 0.65rem', fontSize: '0.76rem' }} onClick={() => reset('local')}>2P Local</button>
          <button type="button" className="btn btn-ghost" style={{ padding: '0.28rem 0.6rem', fontSize: '0.76rem' }} onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>⇅ Flip</button>
          <button type="button" className="btn btn-ghost" style={{ padding: '0.28rem 0.6rem', fontSize: '0.76rem' }} onClick={() => setSoundOn((v) => !v)}>{soundOn ? '🔊' : '🔇'}</button>
        </div>
      </div>

      <section className="panel panel-pad" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', border: '1px solid rgba(250,204,21,0.28)' }}>
        <div>
          <span className="eyebrow">PRO CHESS · CHESS.JS + REACT-CHESSBOARD</span>
          <h1 className="display" style={{ margin: 0, fontSize: '1.35rem' }}>{statusText}</h1>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.8rem' }} onClick={undo} disabled={history.length === 0 || thinking}>Undo</button>
          <button type="button" className="btn btn-primary" style={{ fontSize: '0.8rem' }} onClick={() => reset(mode)}>New Game</button>
        </div>
      </section>

      <section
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
            position: fen,
            boardOrientation: orientation,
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
    </main>
  );
}
