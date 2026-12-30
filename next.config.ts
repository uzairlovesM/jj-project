import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  compress: true,
  httpAgentOptions: {
    keepAlive: true,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2678400,
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [64, 96, 128, 256, 384],
  },
  async redirects() {
    return [
      { source: '/topics/social-quiz', destination: '/topics/social-quiz-platform', permanent: true },
      { source: '/topics/quizzes', destination: '/topics/social-quiz-platform', permanent: true },
      { source: '/topics/friends', destination: '/topics/friend-quiz', permanent: true },
      { source: '/topics/ludo', destination: '/arena/ludo', permanent: true },
      { source: '/topics/chess', destination: '/arena/chess', permanent: true },
      { source: '/games', destination: '/arena', permanent: true },
      { source: '/ludo', destination: '/arena/ludo', permanent: true },
      { source: '/chess', destination: '/arena/chess', permanent: true },
      { source: '/connect4', destination: '/arena/connect-4', permanent: true },
      { source: '/connect-4', destination: '/arena/connect-4', permanent: true },
      { source: '/word-race', destination: '/arena/word-race', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      {
        source: '/fonts/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/art/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/(favicon.ico|icon-192.png|icon-512.png|apple-touch-icon.png|og-nexora.jpg|nexora-hero-orbit.webp|nexora-mark.webp)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/(sitemap.xml|robots.txt|rss.xml|image-sitemap.xml|llms.txt|llms-full.txt|manifest.webmanifest)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' },
        ],
      },
    ];
  },
};

export default nextConfig;
