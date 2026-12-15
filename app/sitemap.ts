import type { MetadataRoute } from 'next';
import { SEO_TOPICS } from '@/lib/seo-topics';
import { absoluteUrl } from '@/lib/site';

const lastModified = new Date('2026-12-10T00:00:00.000Z');

export default function sitemap(): MetadataRoute.Sitemap {
  const publicPages: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl('/'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: absoluteUrl('/topics'),
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: absoluteUrl('/support'),
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: absoluteUrl('/privacy'),
      lastModified,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: absoluteUrl('/terms'),
      lastModified,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];

  const topicPages: MetadataRoute.Sitemap = SEO_TOPICS.map((topic) => ({
    url: absoluteUrl(`/topics/${topic.slug}`),
    lastModified,
    changeFrequency: 'monthly',
    priority: 0.75,
  }));

  return [...publicPages, ...topicPages];
}
