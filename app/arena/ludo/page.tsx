import type { Metadata } from 'next';
import { LudoClient } from './ludo-client';
import { absoluteUrl, languageAlternates } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Ludo Royal — Nexora Arena',
  description: 'Play ultra-realistic 15×15 Ludo Royal with 3D animated dice, safe stars, captures, Smart AI, and 2–4 player local multiplayer.',
  alternates: languageAlternates('/arena/ludo'),
  openGraph: {
    title: 'Ludo Royal — Nexora Arena',
    description: 'Luxury 15×15 Ludo board with glossy gem tokens, 3D dice roll, and Smart AI.',
    url: absoluteUrl('/arena/ludo'),
    type: 'website',
  },
};

export default function LudoPage() {
  return <LudoClient />;
}
