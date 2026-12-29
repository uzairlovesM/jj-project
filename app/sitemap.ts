import type { MetadataRoute } from 'next';
import { SEO_TOPICS } from '@/lib/seo-topics';
import { absoluteUrl, LAST_CONTENT_UPDATE } from '@/lib/site';

const lastModified = new Date(LAST_CONTENT_UPDATE);

function languageAlternates(path: string) {
  const url = absoluteUrl(path);
  return {
    languages: {
      en: url,
      ur: url,
      'x-default': url,
    },
  };
}

export default function sitemap(): MetadataRoute.Sitemap {
  const publicPages: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl('/'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 1,
      images: [absoluteUrl('/og-nexora.jpg'), absoluteUrl('/nexora-hero-orbit.webp')],
      alternates: languageAlternates('/'),
    },
    {
      url: absoluteUrl('/arena'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.95,
      images: [
        absoluteUrl('/art/party-room.webp'),
        absoluteUrl('/art/league-crown.webp'),
        absoluteUrl('/art/duel-signal.webp'),
        absoluteUrl('/art/daily-pulse.webp'),
      ],
      alternates: languageAlternates('/arena'),
    },
    {
      url: absoluteUrl('/arena/ludo'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.9,
      images: [absoluteUrl('/art/party-room.webp')],
      alternates: languageAlternates('/arena/ludo'),
    },
    {
      url: absoluteUrl('/arena/chess'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.9,
      images: [absoluteUrl('/art/league-crown.webp')],
      alternates: languageAlternates('/arena/chess'),
    },
    {
      url: absoluteUrl('/arena/connect-4'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.85,
      images: [absoluteUrl('/art/duel-signal.webp')],
      alternates: languageAlternates('/arena/connect-4'),
    },
    {
      url: absoluteUrl('/arena/word-race'),
      lastModified,
      changeFrequency: 'daily',
      priority: 0.85,
      images: [absoluteUrl('/art/daily-pulse.webp')],
      alternates: languageAlternates('/arena/word-race'),
    },
    {
      url: absoluteUrl('/arena/arcade'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.9,
      images: [absoluteUrl('/arena/arcade/opengraph-image')],
      alternates: languageAlternates('/arena/arcade'),
    },
    {
      url: absoluteUrl('/arena/memory-matrix'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.85,
      images: [absoluteUrl('/arena/memory-matrix/opengraph-image')],
      alternates: languageAlternates('/arena/memory-matrix'),
    },
    {
      url: absoluteUrl('/arena/reflex-orb'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.85,
      images: [absoluteUrl('/arena/reflex-orb/opengraph-image')],
      alternates: languageAlternates('/arena/reflex-orb'),
    },
    {
      url: absoluteUrl('/features'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.9,
      images: [
        absoluteUrl('/features/opengraph-image'),
        absoluteUrl('/art/campaign-forge.webp'),
        absoluteUrl('/art/creator-studio.webp'),
        absoluteUrl('/art/eclipse-arena.webp'),
      ],
      alternates: languageAlternates('/features'),
    },
    {
      url: absoluteUrl('/how-it-works'),
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.85,
      images: [
        absoluteUrl('/how-it-works/opengraph-image'),
        absoluteUrl('/art/friend-network.webp'),
        absoluteUrl('/art/result-reveal.webp'),
      ],
      alternates: languageAlternates('/how-it-works'),
    },
    {
      url: absoluteUrl('/topics'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.9,
      images: [absoluteUrl('/topics/opengraph-image'), absoluteUrl('/og-nexora.jpg')],
      alternates: languageAlternates('/topics'),
    },
    {
      url: absoluteUrl('/faq'),
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.8,
      images: [absoluteUrl('/faq/opengraph-image')],
      alternates: languageAlternates('/faq'),
    },
    {
      url: absoluteUrl('/about'),
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.7,
      images: [absoluteUrl('/about/opengraph-image'), absoluteUrl('/nexora-mark.webp')],
      alternates: languageAlternates('/about'),
    },
    {
      url: absoluteUrl('/changelog'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.7,
      images: [absoluteUrl('/changelog/opengraph-image')],
      alternates: languageAlternates('/changelog'),
    },
    {
      url: absoluteUrl('/support'),
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.6,
      images: [absoluteUrl('/support/opengraph-image')],
      alternates: languageAlternates('/support'),
    },
    {
      url: absoluteUrl('/privacy'),
      lastModified,
      changeFrequency: 'yearly',
      priority: 0.3,
      alternates: languageAlternates('/privacy'),
    },
    {
      url: absoluteUrl('/terms'),
      lastModified,
      changeFrequency: 'yearly',
      priority: 0.3,
      alternates: languageAlternates('/terms'),
    },
  ];

  const topicPages: MetadataRoute.Sitemap = SEO_TOPICS.map((topic) => ({
    url: absoluteUrl(`/topics/${topic.slug}`),
    lastModified,
    changeFrequency: 'monthly',
    priority: 0.75,
    images: [absoluteUrl(`/topics/${topic.slug}/opengraph-image`)],
    alternates: languageAlternates(`/topics/${topic.slug}`),
  }));

  return [...publicPages, ...topicPages];
}
