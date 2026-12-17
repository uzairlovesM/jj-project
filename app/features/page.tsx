import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { absoluteUrl, languageAlternates, SITE_URL } from '@/lib/site';

const canonical = absoluteUrl('/features');

export const metadata: Metadata = {
  title: 'Features',
  description: 'Explore Nexora features: Campaign Forge, Creator Question Bank, Eclipse Arena player, friend circles, and creator-controlled result reveals.',
  keywords: ['Nexora features', 'quiz campaign builder', 'creator question bank', 'social quiz platform', 'leaderboard controls'],
  alternates: languageAlternates('/features'),
  openGraph: {
    title: 'Nexora Features — Built for social quiz campaigns',
    description: 'Campaign Forge, private question bank, friend circles, and controlled result reveals in one place.',
    url: canonical,
    type: 'website',
    images: [{ url: '/features/opengraph-image', width: 1200, height: 630, alt: 'Nexora features' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nexora Features — Built for social quiz campaigns',
    description: 'Campaign Forge, private question bank, friend circles, and controlled result reveals in one place.',
    images: ['/features/opengraph-image'],
  },
};

const features = [
  {
    code: '01 / BUILDER',
    tag: 'Campaign Forge',
    title: 'Flexible quiz campaign creation',
    description: 'Build single-choice, multi-select, true/false, and short-text quiz campaigns with custom schedules, visibility rules, and cover artwork.',
    highlights: ['4 question formats', 'Auto-lock after 1st attempt', 'Public, Friends-Only, or Code-Only'],
    art: '/art/campaign-forge.webp',
    href: '/topics/quiz-campaigns',
  },
  {
    code: '02 / LIBRARY',
    tag: 'Question Vault',
    title: 'Reusable Creator Question Bank',
    description: 'Save your strongest questions in a private owner-scoped library, search by category, and reuse items across new campaigns with fresh option IDs.',
    highlights: ['Private owner-only access', 'Category search & filtering', 'Fresh option IDs on reuse'],
    art: '/art/question-vault.webp',
    href: '/topics/quiz-campaigns',
  },
  {
    code: '03 / ARENA',
    tag: 'Eclipse Arena',
    title: 'Focused, distraction-free quiz player',
    description: 'Participants see live attempt progress, clear pacing indicators, and accessible option states—without exposing answer keys before release.',
    highlights: ['Live progress & pacing bar', 'Keyboard & focus-visible ready', 'Zero answer-key leakage'],
    art: '/art/eclipse-arena.webp',
    href: '/topics/social-quiz-platform',
  },
  {
    code: '04 / CIRCLE',
    tag: 'Friend Network',
    title: 'Mutual friendships, follows, and groups',
    description: 'Separate mutual friendships from one-way follows, organize friend groups, and keep friends-only campaigns strictly for accepted friends.',
    highlights: ['Mutual friends vs. follows', 'Custom friend groups', 'Codes cannot bypass friend checks'],
    art: '/art/friend-network.webp',
    href: '/topics/friend-quiz',
  },
  {
    code: '05 / REVEAL',
    tag: 'Result Controls',
    title: 'Release scores and leaderboards on your terms',
    description: 'Choose instant, post-completion, manual, or scheduled result release, and set leaderboard visibility to creator, participants, public, or hidden.',
    highlights: ['4 result-release modes', 'Score-only or full answer review', '4 leaderboard visibility levels'],
    art: '/art/league-crown.webp',
    href: '/topics/quiz-results-and-leaderboards',
  },
  {
    code: '06 / PRIVACY',
    tag: 'Safety & Trust',
    title: 'Private schemas and teen safety defaults',
    description: 'Answer keys and birthdates live in private database schemas, protected by row-level security and stricter default messaging rules for teen accounts.',
    highlights: ['Isolated private DB schemas', 'Stricter 13–17 messaging defaults', 'Cookie-free DNT analytics'],
    art: '/art/community-square.webp',
    href: '/topics/private-results',
  },
];

export default function FeaturesPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: 'Nexora Features',
        description: metadata.description,
        url: canonical,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: { '@id': `${SITE_URL}/#application` },
      },
      {
        '@type': 'ItemList',
        name: 'Nexora Platform Capabilities',
        itemListElement: features.map((feature, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: feature.title,
          description: feature.description,
          url: absoluteUrl(feature.href),
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Features', item: canonical },
        ],
      },
    ],
  };

  return (
    <main className="page-main seo-hub">
      <JsonLd data={structuredData} />
      <nav className="seo-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Features</span>
      </nav>
      <section className="seo-hub-hero">
        <span className="eyebrow">PLATFORM CAPABILITIES</span>
        <h1 className="display page-title">Built for thoughtful quizzes and real circles.</h1>
        <p className="seo-lead">Every part of Nexora is designed to give creators control over access, pacing, and result reveals while keeping participant data private.</p>
        <div className="support-contact-row" style={{ marginTop: '1.5rem' }}>
          <Link href="/login" className="btn btn-primary">Start building free <span aria-hidden="true">↗</span></Link>
          <Link href="/how-it-works" className="btn btn-secondary">See how it works</Link>
        </div>
      </section>

      <section className="seo-topic-grid" aria-label="Nexora features">
        {features.map((feature) => (
          <article className="seo-topic-card" key={feature.code}>
            <span className="seo-topic-index">{feature.code}</span>
            <div style={{ marginBlock: '0.85rem', borderRadius: '14px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.08)', aspectRatio: '4 / 3', width: '100%', background: '#120820' }}><Image src={feature.art} width={960} height={720} alt={feature.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /></div>
            <span className="tag">{feature.tag}</span>
            <h2><Link href={feature.href}>{feature.title}</Link></h2>
            <p>{feature.description}</p>
            <ul style={{ margin: '0.75rem 0 1rem', paddingLeft: '1.15rem', color: 'var(--ink-300)', fontSize: '0.88rem', display: 'grid', gap: '0.3rem' }}>
              {feature.highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <Link className="seo-topic-link" href={feature.href}>Read guide <span aria-hidden="true">↗</span></Link>
          </article>
        ))}
      </section>

      <section className="seo-bottom-note panel panel-pad">
        <span className="eyebrow">MULTILINGUAL &amp; COOKIE-FREE</span>
        <h2>English, Urdu, and Roman Urdu — without ad trackers.</h2>
        <p>Switch between English, <span lang="ur" dir="rtl" className="font-arabic">اردو</span>, and Roman Urdu directly in the header, and explore with privacy-first, cookie-free analytics. Check our <Link href="/faq">FAQ</Link>, <Link href="/changelog">Changelog</Link>, or <Link href="/privacy">Privacy Policy</Link> for full details.</p>
      </section>
    </main>
  );
}
