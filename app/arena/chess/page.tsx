import type { Metadata } from 'next';
import { ChessClient } from './chess-client';
import { absoluteUrl, languageAlternates } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Pro Chess Arena — Nexora Arena',
  description: 'Play full-rules Pro Chess powered by chess.js and react-chessboard with drag-and-drop luxury styling and Smart AI.',
  alternates: languageAlternates('/arena/chess'),
  openGraph: {
    title: 'Pro Chess Arena — Nexora Arena',
    description: 'Luxury obsidian & royal gold chessboard with full rules engine and Smart AI.',
    url: absoluteUrl('/arena/chess'),
    type: 'website',
  },
};

export default function ChessPage() {
  return <ChessClient />;
}
