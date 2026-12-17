import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { absoluteUrl, languageAlternates, SITE_URL, SUPPORT_EMAIL } from '@/lib/site';

const canonical = absoluteUrl('/about');

export const metadata: Metadata = {
  title: 'About Nexora',
  description: 'Learn about Nexora, our privacy-first social quiz architecture, cookie-free analytics, and our mission to bring curious minds together.',
  alternates: languageAlternates('/about'),
  openGraph: {
    title: 'About Nexora — Built for curious minds',
    description: 'Privacy-first social quiz campaigns with creator-controlled reveals and zero ad trackers.',
    url: canonical,
    type: 'website',
    images: [{ url: '/about/opengraph-image', width: 1200, height: 630, alt: 'About Nexora' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'About Nexora — Built for curious minds',
    description: 'Privacy-first social quiz campaigns with creator-controlled reveals and zero ad trackers.',
    images: ['/about/opengraph-image'],
  },
};

export default function AboutPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AboutPage',
        name: 'About Nexora',
        description: metadata.description,
        url: canonical,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'About', item: canonical },
        ],
      },
    ],
  };

  return (
    <main className="page-main seo-article-page">
      <JsonLd data={structuredData} />
      <nav className="seo-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">About</span>
      </nav>
      <article className="seo-article">
        <header className="seo-article-header">
          <span className="eyebrow">ABOUT NEXORA</span>
          <h1 className="display page-title">Knowledge is better when it brings people together.</h1>
          <p className="seo-lead">Nexora is a social quiz campaign platform designed to make shared curiosity feel personal, fair, and spoiler-free.</p>
        </header>

        <section className="seo-article-section">
          <h2>Why we built Nexora</h2>
          <p>Most quiz tools treat questions like disposable forms or noisy ad-driven trivia feeds. Nexora was built for circles—friends, study groups, and curious communities—who want to create thoughtful challenges and discuss the answers together once everyone has finished.</p>
        </section>

        <section className="seo-article-section">
          <h2>Privacy &amp; Security by Design</h2>
          <p>Answer keys and participant birthdates are isolated in private database schemas protected by row-level security. Teen accounts (ages 13–17) enforce stricter default messaging controls, and production analytics run completely cookie-free while respecting browser Do Not Track.</p>
          <ul style={{ paddingLeft: '1.25rem', display: 'grid', gap: '0.45rem', color: 'var(--ink-200)', marginTop: '0.85rem' }}>
            <li><strong>Private database isolation:</strong> Answer keys and raw scores stay out of participant-facing attempt payloads.</li>
            <li><strong>Nonce-based CSP &amp; Trusted Types:</strong> Production pages enforce strict Content Security Policy headers.</li>
            <li><strong>Multilingual experience:</strong> Switch seamlessly between English, Urdu (<span lang="ur" dir="rtl" className="font-arabic">اردو</span>), and Roman Urdu.</li>
          </ul>
        </section>

        <section className="seo-article-section">
          <h2>Explore more &amp; get in touch</h2>
          <p>Read our <Link href="/features">Features overview</Link>, <Link href="/how-it-works">How it works</Link>, <Link href="/changelog">Changelog</Link>, or <Link href="/privacy">Privacy Policy</Link>. For feedback or support, visit <Link href="/support">Support</Link> or email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
        </section>
      </article>
    </main>
  );
}
