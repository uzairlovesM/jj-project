import type { Metadata } from 'next';
import { MemoryMatrixClient } from './memory-matrix-client';

export const metadata: Metadata = {
  title: 'Memory Matrix · Nexora Arena',
  description: 'Watch the glowing gold matrix sequence, repeat the pattern, climb from 3x3 to 6x6 grids, and chase your high score.',
};

export default function MemoryMatrixPage() {
  return <MemoryMatrixClient />;
}
