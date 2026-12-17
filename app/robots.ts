import type { MetadataRoute } from 'next';
import { absoluteUrl, SITE_URL } from '@/lib/site';

const disallowedPrivatePaths = [
  '/api/',
  '/auth',
  '/login',
  '/dashboard',
  '/messages',
  '/friends',
  '/notifications',
  '/onboarding',
  '/settings',
  '/profile',
  '/campaigns',
  '/community',
  '/join',
];

const publicAllowPaths = [
  '/',
  '/arena',
  '/features',
  '/how-it-works',
  '/topics',
  '/faq',
  '/about',
  '/changelog',
  '/support',
  '/privacy',
  '/terms',
  '/llms.txt',
  '/llms-full.txt',
  '/rss.xml',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: publicAllowPaths,
        disallow: disallowedPrivatePaths,
      },
      {
        userAgent: 'Googlebot',
        allow: publicAllowPaths,
        disallow: disallowedPrivatePaths,
      },
      {
        userAgent: 'Googlebot-Image',
        allow: ['/', '/art/', '/og-nexora.jpg', '/nexora-hero-orbit.webp', '/nexora-mark.webp'],
        disallow: ['/api/', '/auth', '/dashboard', '/messages', '/profile'],
      },
      {
        userAgent: 'Bingbot',
        allow: publicAllowPaths,
        disallow: disallowedPrivatePaths,
      },
      {
        userAgent: ['OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'anthropic-ai', 'Google-Extended', 'Applebot'],
        allow: publicAllowPaths,
        disallow: disallowedPrivatePaths,
      },
    ],
    sitemap: [absoluteUrl('/sitemap.xml'), absoluteUrl('/image-sitemap.xml')],
    host: SITE_URL,
  };
}
