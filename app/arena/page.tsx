import type { Metadata } from 'next';
import { ArenaHubClient } from './arena-hub-client';
import { absoluteUrl, languageAlternates } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Nexora Arena — Multiplayer Duels & Daily Games',
  description: 'Play live Connect 4 duels with public Quick Join or private invite codes, and compete on the Daily Word Race leaderboard.',
  alternates: languageAlternates('/arena'),
  openGraph: {
    title: 'Nexora Arena — Multiplayer Duels & Daily Games',
    description: 'Play live 1v1 Connect 4 duels and solve the Daily Word Race with your circle.',
    url: absoluteUrl('/arena'),
    type: 'website',
  },
};

export default function ArenaPage() {
  return <ArenaHubClient />;
}
