import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/'],
      disallow: [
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
      ],
    },
    sitemap: [absoluteUrl('/sitemap.xml'), absoluteUrl('/image-sitemap.xml')],
  };
}
