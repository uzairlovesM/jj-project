export const SITE_URL = 'https://nexora-xi-pied.vercel.app';
export const SITE_NAME = 'Nexora';
export const SITE_TAGLINE = 'Social quiz campaigns';
export const SUPPORT_EMAIL = 'Waheed786dar@gmail.com';
export const LAST_CONTENT_UPDATE = '2026-12-29T00:00:00.000Z';

export function absoluteUrl(path = '/') {
  return new URL(path, SITE_URL).toString();
}

export function languageAlternates(path = '/') {
  const url = absoluteUrl(path);
  return {
    canonical: url,
    languages: {
      en: url,
      ur: url,
      'x-default': url,
    },
  };
}

export const DEFAULT_DESCRIPTION =
  'Create quiz campaigns, challenge your circle, chat privately in real time, and play Ludo Royal, Pro Chess, Connect 4, Word Race, Memory Matrix and Reflex Orb on Nexora.';

export const PUBLIC_STATIC_ROUTES = [
  { path: '/', changeFrequency: 'weekly' as const, priority: 1 },
  { path: '/arena', changeFrequency: 'weekly' as const, priority: 0.95 },
  { path: '/arena/ludo', changeFrequency: 'weekly' as const, priority: 0.9 },
  { path: '/arena/chess', changeFrequency: 'weekly' as const, priority: 0.9 },
  { path: '/arena/connect-4', changeFrequency: 'weekly' as const, priority: 0.85 },
  { path: '/arena/word-race', changeFrequency: 'daily' as const, priority: 0.85 },
  { path: '/arena/memory-matrix', changeFrequency: 'weekly' as const, priority: 0.85 },
  { path: '/arena/reflex-orb', changeFrequency: 'weekly' as const, priority: 0.85 },
  { path: '/arena/arcade', changeFrequency: 'weekly' as const, priority: 0.9 },
  { path: '/features', changeFrequency: 'weekly' as const, priority: 0.9 },
  { path: '/how-it-works', changeFrequency: 'monthly' as const, priority: 0.85 },
  { path: '/topics', changeFrequency: 'weekly' as const, priority: 0.9 },
  { path: '/faq', changeFrequency: 'monthly' as const, priority: 0.8 },
  { path: '/about', changeFrequency: 'monthly' as const, priority: 0.7 },
  { path: '/changelog', changeFrequency: 'weekly' as const, priority: 0.7 },
  { path: '/support', changeFrequency: 'monthly' as const, priority: 0.6 },
  { path: '/privacy', changeFrequency: 'yearly' as const, priority: 0.3 },
  { path: '/terms', changeFrequency: 'yearly' as const, priority: 0.3 },
];
