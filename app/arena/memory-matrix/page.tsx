import type { Metadata } from 'next';
import { absoluteUrl, languageAlternates } from '@/lib/site';
import { MemoryMatrixClient } from './memory-matrix-client';

export const metadata: Metadata = {
  title: 'Memory Matrix · Pattern Precision Game',
  description: 'Watch the glowing gold matrix sequence, repeat the pattern, climb from 3x3 to 6x6 grids, and chase your high score free in your browser.',
  alternates: languageAlternates('/arena/memory-matrix'),
  openGraph: {
    title: 'Memory Matrix · Nexora Arena',
    description: 'Memorize glowing golden sequences across evolving 3×3 to 6×6 grids in Classic, Blitz, and Zen modes.',
    url: absoluteUrl('/arena/memory-matrix'),
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Memory Matrix · Nexora Arena',
    description: 'Pattern-precision browser arcade from 3×3 to 6×6 grids with streak multipliers.',
  },
};

const gameSchema = {
  '@context': 'https://schema.org',
  '@type': 'VideoGame',
  name: 'Memory Matrix',
  url: absoluteUrl('/arena/memory-matrix'),
  genre: ['Puzzle', 'Memory', 'Arcade'],
  gamePlatform: 'Web Browser',
  operatingSystem: 'Any',
  applicationCategory: 'Game',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
};

export default function MemoryMatrixPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(gameSchema).replace(/</g, '\\u003c') }}
      />
      <MemoryMatrixClient />
    </>
  );
}
