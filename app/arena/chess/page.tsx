import type { Metadata } from 'next';
import { Suspense } from 'react';
import { absoluteUrl, languageAlternates } from '@/lib/site';
import { ChessClient } from './chess-client';

export const metadata: Metadata = {
  title: 'Pro Chess Arena — Live Multiplayer & AI',
  description: 'Play real-time multiplayer Chess powered by chess.js and react-chessboard, with Quick Join matchmaking, private rooms, and Smart AI.',
  alternates: languageAlternates('/arena/chess'),
  openGraph: {
    title: 'Pro Chess Arena — Nexora Arena',
    description: 'Play real-time multiplayer Chess powered by chess.js and react-chessboard on Nexora Arena.',
    url: absoluteUrl('/arena/chess'),
    images: [{ url: '/art/league-crown.webp', width: 960, height: 720, alt: 'Pro Chess Arena on Nexora' }],
  },
};

export default function ChessPage() {
  return (
    <Suspense fallback={<main className="page-main"><p className="muted">Loading Pro Chess Arena…</p></main>}>
      <ChessClient />
    </Suspense>
  );
}
