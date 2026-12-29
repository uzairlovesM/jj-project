import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Nexora — Social quizzes & live multiplayer arena',
    short_name: 'Nexora',
    description:
      'Create quiz campaigns, connect with friends, and play live multiplayer Ludo Royal, Pro Chess, Connect 4 and Daily Word Race on Nexora.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'portrait-primary',
    background_color: '#13091f',
    theme_color: '#13091f',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
    ],
    shortcuts: [
      {
        name: 'Play Ludo Royal',
        short_name: 'Ludo',
        description: 'Open Ludo Royal 15×15 live multiplayer & AI',
        url: '/arena/ludo',
        icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Play Pro Chess',
        short_name: 'Chess',
        description: 'Open Pro Chess Arena powered by chess.js',
        url: '/arena/chess',
        icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Live Arena Lobby',
        short_name: 'Arena',
        description: 'Join open multiplayer rooms or quick-match',
        url: '/arena',
        icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Pro Arcade',
        short_name: 'Arcade',
        description: '74+ ready-made chess variants, daily puzzle & live TV',
        url: '/arena/arcade',
        icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Daily Word Race',
        short_name: 'Word Race',
        description: 'Solve today’s 5-letter word challenge',
        url: '/arena/word-race',
        icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
    categories: ['games', 'social', 'education'],
    lang: 'en',
  };
}
