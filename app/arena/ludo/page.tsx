import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LudoClient } from './ludo-client';

export const metadata: Metadata = {
  title: 'Ludo Royal — Nexora Arena',
  description: 'Play luxury 15×15 Ludo Royal online in real time with friends, Quick Join matchmaking, 3 Smart AI bots, or local pass-and-play.',
};

export default function LudoPage() {
  return (
    <Suspense fallback={<main className="page-main"><p className="muted">Loading Ludo Royal…</p></main>}>
      <LudoClient />
    </Suspense>
  );
}
