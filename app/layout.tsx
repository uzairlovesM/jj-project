import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { preconnect } from 'react-dom';
import './globals.css';
import '../styles/animations.css';
import './nexora-motion.css';
import './nexora-design-system.css';
import './nexora-v3-motion.css';
import { LanguageProvider } from '@/lib/i18n';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { JsonLd } from '@/components/json-ld';
import { AppwriteAnalytics } from '@/components/appwrite-analytics';
import { WebVitalsReporter } from '@/components/web-vitals-reporter';
import { NetworkStatusBanner } from '@/components/network-status-banner';
import { BackToTopButton } from '@/components/back-to-top';
import { DailyPulseNotifier } from '@/components/daily-pulse-notifier';
import { PwaInstallPrompt } from '@/components/pwa-install-prompt';
import { MotionProvider } from '@/components/motion-provider';
import { ReadingProgressBar } from '@/components/reading-progress';
import { CommandPalette } from '@/components/command-palette';
import { MonetagAds } from '@/components/monetag-ads';
import { absoluteUrl, DEFAULT_DESCRIPTION, SITE_URL, SUPPORT_EMAIL } from '@/lib/site';
import { getSupabaseUserSafely } from '@/lib/supabase/server';
import { verifyFirebaseSession } from '@/lib/dal/auth';

const lato = localFont({ src: [{ path: '../public/fonts/lato-regular-subset.woff2', weight: '400', style: 'normal' }, { path: '../public/fonts/lato-bold-subset.woff2', weight: '700', style: 'normal' }], variable: '--font-lato', display: 'swap' });
const notoNaskhArabic = localFont({ src: '../public/fonts/noto-naskh-arabic-subset.woff2', variable: '--font-noto-naskh', display: 'swap', weight: '400' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Nexora — Social quiz campaigns', template: '%s | Nexora' },
  description: DEFAULT_DESCRIPTION,
  applicationName: 'Nexora',
  category: 'social networking',
  creator: 'Nexora',
  publisher: 'Nexora',
  keywords: ['Nexora', 'social quizzes', 'quiz campaigns', 'friend quizzes', 'community challenges', 'controlled quiz results'],
  alternates: {
    canonical: absoluteUrl('/'),
    languages: {
      en: absoluteUrl('/'),
      ur: absoluteUrl('/'),
      'x-default': absoluteUrl('/'),
    },
    types: { 'application/rss+xml': absoluteUrl('/rss.xml') },
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
  icons: {
    icon: [{ url: '/favicon.ico', sizes: 'any' }, { url: '/icon-192.png', type: 'image/png', sizes: '192x192' }, { url: '/icon-512.png', type: 'image/png', sizes: '512x512' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'Nexora — Social quiz campaigns',
    description: DEFAULT_DESCRIPTION,
    url: SITE_URL,
    siteName: 'Nexora',
    type: 'website',
    locale: 'en_US',
    alternateLocale: ['ur_PK'],
    images: [{ url: '/og-nexora.jpg', width: 1200, height: 630, alt: 'Nexora — social quiz campaigns' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nexora — Social quiz campaigns',
    description: DEFAULT_DESCRIPTION,
    images: ['/og-nexora.jpg'],
  },
};

export const viewport: Viewport = { themeColor: '#13091f', width: 'device-width', initialScale: 1, colorScheme: 'dark' };

export const dynamic = 'force-dynamic';

function getSupabaseOrigin() {
  const configuredUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!configuredUrl) return undefined;
  try {
    return new URL(configuredUrl).origin;
  } catch {
    return undefined;
  }
}

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'Nexora',
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: absoluteUrl('/nexora-mark.webp'),
      },
      email: SUPPORT_EMAIL,
      publishingPrinciples: absoluteUrl('/privacy'),
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: SUPPORT_EMAIL,
        url: absoluteUrl('/support'),
        availableLanguage: ['English', 'Urdu'],
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'Nexora',
      url: SITE_URL,
      description: DEFAULT_DESCRIPTION,
      publisher: { '@id': `${SITE_URL}/#organization` },
      inLanguage: ['en', 'ur'],
      copyrightYear: 2026,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${absoluteUrl('/topics')}?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'WebApplication',
      '@id': `${SITE_URL}/#application`,
      name: 'Nexora',
      url: SITE_URL,
      applicationCategory: 'SocialNetworkingApplication',
      operatingSystem: 'Web',
      browserRequirements: 'Requires JavaScript and a modern web browser',
      softwareVersion: '8.0',
      screenshot: absoluteUrl('/og-nexora.jpg'),
      description: DEFAULT_DESCRIPTION,
      publisher: { '@id': `${SITE_URL}/#organization` },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      featureList: [
        'Create quiz campaigns and question sets',
        'Play Ludo Royal, Pro Chess, Connect 4, Daily Word Race, Memory Matrix and Reflex Orb',
        'Choose public, friends-only or code-only campaign access',
        'Connect through mutual friendships and one-way follows',
        'Choose campaign result-release and leaderboard visibility settings',
        'Use direct and group messaging with available privacy controls',
        'Save and reuse questions in a private creator question bank',
      ],
    },
  ],
};

const MONETAG_VIGNETTE_SNIPPET = `(function(s){s.dataset.zone='12514949',s.src='https://n6wxm.com/vignette.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))`;
const MONETAG_IPP_SNIPPET = `(function(s){s.dataset.zone='12514954',s.src='https://nap5k.com/tag.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))`;

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const [user, fbSession, headerList] = await Promise.all([getSupabaseUserSafely(), verifyFirebaseSession(), headers()]);
  const isSignedIn = Boolean(user || fbSession);
  const nonce = headerList.get('x-nonce') ?? undefined;

  const supabaseOrigin = getSupabaseOrigin();
  if (supabaseOrigin) preconnect(supabaseOrigin, { crossOrigin: 'anonymous' });
  preconnect('https://sgp.cloud.appwrite.io', { crossOrigin: 'anonymous' });

  return (
    <html lang="en" dir="ltr" className={`${lato.variable} ${notoNaskhArabic.variable}`}>
      <head>
        {/* Exact verbatim Monetag snippets in <head> for automated Installation Check verification */}
        <script dangerouslySetInnerHTML={{ __html: MONETAG_VIGNETTE_SNIPPET }} />
        <script dangerouslySetInnerHTML={{ __html: MONETAG_IPP_SNIPPET }} />
      </head>
      <body>
        <AppwriteAnalytics />
        <WebVitalsReporter />
        <JsonLd data={structuredData} />
        <LanguageProvider>
          <MotionProvider>
            <div className="app-shell">
              <ReadingProgressBar />
              <CommandPalette />
              <a href="#main-content" className="skip-link">Skip to content</a>
              <NetworkStatusBanner />
              <SiteHeader initialSignedIn={isSignedIn} />
              <div id="main-content">{children}</div>
              <SiteFooter initialSignedIn={isSignedIn} />
              <BackToTopButton />
              <PwaInstallPrompt />
              <DailyPulseNotifier signedIn={isSignedIn} />
              <MonetagAds nonce={nonce} />
            </div>
          </MotionProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
