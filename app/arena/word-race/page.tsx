import type { Metadata } from 'next';
import { WordRaceClient } from './word-race-client';
import { absoluteUrl, languageAlternates } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Daily Word Race — Nexora Arena',
  description: 'Solve today’s secret 5-letter word in 6 tries and compete on the live Nexora leaderboard.',
  alternates: languageAlternates('/arena/word-race'),
  openGraph: {
    title: 'Daily Word Race — Nexora Arena',
    description: 'Solve today’s 5-letter word in 6 tries and share your grid.',
    url: absoluteUrl('/arena/word-race'),
    type: 'website',
  },
};

export default function WordRacePage() {
  return <WordRaceClient />;
}
