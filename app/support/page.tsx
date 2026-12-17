import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { absoluteUrl, languageAlternates, SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Support',
  description: 'Get help with your Nexora account, campaigns, messages and privacy settings.',
  alternates: languageAlternates('/support'),
  openGraph: {
    title: 'Nexora Support',
    description: 'Get help with your Nexora account, campaigns, messages and privacy settings.',
    url: absoluteUrl('/support'),
    type: 'website',
    images: [{ url: '/support/opengraph-image', width: 1200, height: 630, alt: 'Nexora Support' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nexora Support',
    description: 'Get help with your Nexora account, campaigns, messages and privacy settings.',
    images: ['/support/opengraph-image'],
  },
};

const supportAddress = 'Waheed786dar@gmail.com';
const supportMail = `mailto:${supportAddress}?subject=${encodeURIComponent('Nexora support request')}`;

export default function SupportPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ContactPage',
        name: 'Nexora Support',
        description: metadata.description,
        url: absoluteUrl('/support'),
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: supportAddress,
          availableLanguage: ['English', 'Urdu'],
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Support', item: absoluteUrl('/support') },
        ],
      },
    ],
  };

  return (
    <main className="page-main support-page">
      <JsonLd data={structuredData} />
      <section className="support-hero panel">
        <span className="eyebrow">NEXORA SUPPORT</span>
        <h1 className="page-title display">We’re here to help.</h1>
        <p className="support-lead">A login issue, a campaign that will not submit, or a question about privacy? Check our <Link href="/faq">FAQ</Link> or send the details so we have the context needed to investigate.</p>
        <div className="support-contact-row">
          <a className="btn btn-primary" href={supportMail}>Email support <span aria-hidden="true">↗</span></a>
          <a className="btn btn-secondary support-email" href={supportMail}>{supportAddress}</a>
        </div>
        <p className="support-note">For account safety, never send your password, sign-in code, recovery code or private answer keys by email.</p>
      </section>

      <section className="support-content-grid" aria-labelledby="support-topics-heading">
        <div>
          <span className="eyebrow">HELP TOPICS</span>
          <h2 id="support-topics-heading" className="section-title">What can we help with?</h2>
          <div className="support-topic-list">
            <article className="support-topic"><span className="support-topic-number">01</span><div><h3>Account and sign-in</h3><p>Include the page you were on and the exact time the sign-in attempt failed. Do not send authentication codes.</p></div></article>
            <article className="support-topic"><span className="support-topic-number">02</span><div><h3>Campaigns and results</h3><p>Share the campaign title and what happened when you tried to create, join or submit an attempt.</p></div></article>
            <article className="support-topic"><span className="support-topic-number">03</span><div><h3>Messages and connections</h3><p>Describe the conversation or friend action that failed. Do not forward another member’s private messages without permission.</p></div></article>
            <article className="support-topic"><span className="support-topic-number">04</span><div><h3>Privacy and account safety</h3><p>Tell us which setting concerns you. For urgent safety reports, include the profile or campaign link when it is safe to do so.</p></div></article>
          </div>
        </div>
        <aside className="support-side panel">
          <span className="eyebrow">BEFORE YOU WRITE</span>
          <h2>Help us investigate faster.</h2>
          <ul>
            <li>Describe the steps that led to the issue.</li>
            <li>Include the page URL and a screenshot with private data hidden.</li>
            <li>Tell us what you expected and what happened instead.</li>
          </ul>
          <a href={supportMail} className="support-side-link">Open your email app <span aria-hidden="true">→</span></a>
        </aside>
      </section>
      <section className="support-bottom-cta">
        <div><span className="eyebrow">BACK TO NEXORA</span><h2>Ready to continue?</h2><p>Explore public guides, browse FAQs, or open your Nexora account.</p></div>
        <div className="support-contact-row"><Link href="/faq" className="btn btn-secondary">Browse FAQ</Link><Link href="/topics" className="btn btn-secondary">Explore topics</Link><Link href="/login" className="btn btn-primary">Open Nexora <span aria-hidden="true">↗</span></Link></div>
      </section>
    </main>
  );
}
