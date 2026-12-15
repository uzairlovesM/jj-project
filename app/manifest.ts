import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Nexora — Social quiz campaigns',
    short_name: 'Nexora',
    description: 'Create quiz campaigns, connect with friends and share challenges on Nexora.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#13091f',
    theme_color: '#13091f',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
    ],
    categories: ['social', 'education'],
    lang: 'en',
  };
}
