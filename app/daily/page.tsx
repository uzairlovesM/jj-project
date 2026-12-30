import type { Metadata } from 'next';
import { DailyClient } from './daily-client';

export const metadata: Metadata = {
  title: 'Daily Pulse',
  description: 'Play today’s Daily Word Race, Chess Puzzle, Memory Matrix, and Reflex Orb before the midnight UTC reset.',
};

export default function DailyPage() {
  return <DailyClient />;
}
