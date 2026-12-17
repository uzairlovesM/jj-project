import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { absoluteUrl, languageAlternates, SITE_URL } from '@/lib/site';

const canonical = absoluteUrl('/changelog');

export const metadata: Metadata = {
  title: 'Changelog',
  description: 'Latest Nexora platform updates: SEO & AI search readiness, Eclipse Arena UI, Creator Question Bank, and cookie-free analytics.',
  alternates: languageAlternates('/changelog'),
  openGraph: {
    title: 'Nexora Changelog — Latest releases',
    description: 'Track what is new in Nexora across campaigns, creator tools, privacy, and performance.',
    url: canonical,
    type: 'website',
    images: [{ url: '/changelog/opengraph-image', width: 1200, height: 630, alt: 'Nexora Changelog' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nexora Changelog — Latest releases',
    description: 'Track what is new in Nexora across campaigns, creator tools, privacy, and performance.',
    images: ['/changelog/opengraph-image'],
  },
};

const releases = [
  {
    version: 'V7.5 — December 2026',
    datePublished: '2026-12-17',
    title: 'Profile RPC Fix, Real-Time Upload Progress & Security Hardening',
    items: [
      'Fixed missing private.update_public_profile RPC in Supabase that blocked profile saves and cover uploads.',
      'Added real-time XMLHttpRequest cover image upload progress bar with live percentage (0–100%) and file size readout.',
      'Fixed mobile Back-to-Top button overlapping bottom Save profile changes CTA.',
      'Hardened Supabase RLS across all private tables, fixed room_members policies, added missing FK index, and disabled identifyUsers in Appwrite Analytics.',
      'Added cookie-free, DNT-respecting Core Web Vitals reporter (useReportWebVitals).',
      'Hardened profile/settings/messages server routes against null row crashes.',
    ],
  },
  {
    version: 'V7.4 — December 2026',
    datePublished: '2026-12-16',
    title: 'Search, Rich Schema & AI Discovery Upgrade',
    items: [
      'Added dedicated public pages for Features, How It Works, FAQ, About, and Changelog, each with custom dynamic Open Graph images.',
      'Upgraded Topics Hub with live server-side keyword search (/topics?q=...) matching SearchAction schema.',
      'Upgraded Topic Guides with Article + FAQPage + BreadcrumbList JSON-LD, reading time, table of contents, and hreflang alternates.',
      'Published /llms.txt, /llms-full.txt, expanded /image-sitemap.xml, and upgraded /robots.txt for search and AI answer engines.',
    ],
  },
  {
    version: 'V7.3 — December 2026',
    datePublished: '2026-12-10',
    title: 'Eclipse Arena Visual Expansion',
    items: [
      'Introduced original local vector artwork across community discovery, question vault, join portal, and challenge modes.',
      'Improved mobile navigation, reduced-motion support, and interactive quiz option contrast.',
    ],
  },
  {
    version: 'V7.2 — December 2026',
    datePublished: '2026-12-05',
    title: 'Creator Question Bank & Eclipse Arena Player',
    items: [
      'Added private Creator Question Bank so creators can save, search, and reuse questions with fresh option IDs.',
      'Launched live attempt progress bars and timer pills in the campaign player.',
    ],
  },
  {
    version: 'V7.1 — December 2026',
    datePublished: '2026-12-01',
    title: 'Cookie-Free Appwrite Analytics & Privacy Controls',
    items: [
      'Integrated cookie-free analytics that respect Do Not Track (DNT) and never log personal identifiers or message contents.',
    ],
  },
];

export default function ChangelogPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'Nexora Changelog',
        description: metadata.description,
        url: canonical,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        hasPart: releases.map((release) => ({
          '@type': 'Article',
          headline: `${release.version}: ${release.title}`,
          datePublished: release.datePublished,
          author: { '@id': `${SITE_URL}/#organization` },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Changelog', item: canonical },
        ],
      },
    ],
  };

  return (
    <main className="page-main seo-article-page">
      <JsonLd data={structuredData} />
      <nav className="seo-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Changelog</span>
      </nav>
      <article className="seo-article">
        <header className="seo-article-header">
          <span className="eyebrow">RELEASE NOTES</span>
          <h1 className="display page-title">What’s new on Nexora.</h1>
          <p className="seo-lead">A public record of major platform improvements, creator tools, and privacy upgrades. <a href="/rss.xml">Subscribe via RSS</a>.</p>
        </header>

        {releases.map((release) => (
          <section className="seo-article-section" key={release.version}>
            <span className="tag">{release.version}</span>
            <h2 style={{ marginTop: '0.6rem' }}>{release.title}</h2>
            <ul style={{ paddingLeft: '1.25rem', display: 'grid', gap: '0.5rem', color: 'var(--ink-200)' }}>
              {release.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </article>
    </main>
  );
}
