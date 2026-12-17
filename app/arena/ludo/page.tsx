import type { Metadata } from 'next';
import { Suspense } from 'react';
import { absoluteUrl, languageAlternates } from '@/lib/site';
import { LudoClient } from './ludo-client';

export const metadata: Metadata = {
  title: 'Ludo Royal — Live Multiplayer & AI',
  description: 'Play luxury 15×15 Ludo Royal online in real time with friends, Quick Join matchmaking, 3 Smart AI bots, or local pass-and-play.',
  alternates: languageAlternates('/arena/ludo'),
  openGraph: {
    title: 'Ludo Royal — Nexora Arena',
    description: 'Play luxury 15×15 Ludo Royal online in real time with friends, Quick Join matchmaking, and Smart AI.',
    url: absoluteUrl('/arena/ludo'),
    images: [{ url: '/art/party-room.webp', width: 960, height: 720, alt: 'Ludo Royal on Nexora Arena' }],
  },
};

export default function LudoPage() {
  return (
    <Suspense fallback={<main className="page-main"><p className="muted">Loading Ludo Royal…</p></main>}>
      <LudoClient />
    </Suspense>
  );
}
