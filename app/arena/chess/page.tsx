import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ChessClient } from './chess-client';

export const metadata: Metadata = {
  title: 'Pro Chess Arena — Nexora Arena',
  description: 'Play real-time multiplayer Chess powered by chess.js and react-chessboard, with Quick Join matchmaking, private rooms, and Smart AI.',
};

export default function ChessPage() {
  return (
    <Suspense fallback={<main className="page-main"><p className="muted">Loading Pro Chess Arena…</p></main>}>
      <ChessClient />
    </Suspense>
  );
}
