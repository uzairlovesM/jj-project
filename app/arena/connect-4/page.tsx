import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Connect4Client } from './connect4-client';
import { absoluteUrl, languageAlternates } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Connect 4 Duel — Nexora Arena',
  description: 'Challenge a friend live or play our Smart AI in Nexora Arena Connect 4 Duel.',
  alternates: languageAlternates('/arena/connect-4'),
  openGraph: {
    title: 'Connect 4 Duel — Nexora Arena',
    description: 'Real-time 1v1 Connect 4 duel with glowing Eclipse Arena discs.',
    url: absoluteUrl('/arena/connect-4'),
    type: 'website',
  },
};

export default function Connect4Page() {
  return (
    <Suspense fallback={<main className="page-main"><p className="muted">Loading Connect 4 Arena…</p></main>}>
      <Connect4Client />
    </Suspense>
  );
}
