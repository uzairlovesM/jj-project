import type { Metadata } from 'next';
import { absoluteUrl, languageAlternates } from '@/lib/site';
import { ArcadeClient } from './arcade-client';

export const metadata: Metadata = {
  title: 'Pro Arcade · Ready-Made Chess Variants, Puzzles & Live TV',
  description:
    'Play 74+ open-source Moddable Chess variants with 5 AI levels and Cosmic/Marble/Neon themes, solve the official Lichess Daily Puzzle, and watch live top-rated chess TV free.',
  alternates: languageAlternates('/arena/arcade'),
  openGraph: {
    title: 'Pro Arcade · Nexora Arena',
    description: 'Ready-made MIT chess variants, official Lichess Daily Puzzle, and live chess TV in one realistic Nexora hub.',
    url: absoluteUrl('/arena/arcade'),
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pro Arcade · Nexora Arena',
    description: '74+ chess variants, daily tactical puzzle, and live top-rated chess games free in your browser.',
  },
};

const breadcrumbSchema = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
    { '@type': 'ListItem', position: 2, name: 'Arena', item: absoluteUrl('/arena') },
    { '@type': 'ListItem', position: 3, name: 'Pro Arcade', item: absoluteUrl('/arena/arcade') },
  ],
};

export default function ArcadePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, '\\u003c') }}
      />
      <ArcadeClient />
    </>
  );
}
