import type { Metadata } from 'next';
import { absoluteUrl, languageAlternates } from '@/lib/site';
import { ReflexOrbClient } from './reflex-orb-client';

export const metadata: Metadata = {
  title: 'Reflex Orb · 30s Reaction Speed Arena',
  description: 'High-speed 30-second reaction arena. Tap golden orbs, catch prism bonuses (+1s), dodge red shadow decoys, and beat your fastest average ms.',
  alternates: languageAlternates('/arena/reflex-orb'),
  openGraph: {
    title: 'Reflex Orb · Nexora Arena',
    description: '30-second reaction speed duel with collapsing rings, combo multipliers, and live average ms tracking.',
    url: absoluteUrl('/arena/reflex-orb'),
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Reflex Orb · Nexora Arena',
    description: 'Tap Gold & Prism orbs, dodge red decoys, and track your live average ms.',
  },
};

const gameSchema = {
  '@context': 'https://schema.org',
  '@type': 'VideoGame',
  name: 'Reflex Orb',
  url: absoluteUrl('/arena/reflex-orb'),
  genre: ['Action', 'Reflex', 'Arcade'],
  gamePlatform: 'Web Browser',
  operatingSystem: 'Any',
  applicationCategory: 'Game',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
};

export default function ReflexOrbPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(gameSchema).replace(/</g, '\\u003c') }}
      />
      <ReflexOrbClient />
    </>
  );
}
