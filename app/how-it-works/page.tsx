import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { absoluteUrl, languageAlternates, SITE_URL } from '@/lib/site';

const canonical = absoluteUrl('/how-it-works');

export const metadata: Metadata = {
  title: 'How it works',
  description: 'Learn how Nexora works in three steps: create a quiz campaign with intention, invite your circle, and reveal results on your terms.',
  keywords: ['how Nexora works', 'create quiz campaign', 'invite friends quiz', 'release quiz results'],
  alternates: languageAlternates('/how-it-works'),
  openGraph: {
    title: 'How Nexora Works — Create, Connect, Reveal',
    description: 'Three simple steps to run social quiz campaigns with your circle on Nexora.',
    url: canonical,
    type: 'article',
    images: [{ url: '/how-it-works/opengraph-image', width: 1200, height: 630, alt: 'How Nexora works' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'How Nexora Works — Create, Connect, Reveal',
    description: 'Three simple steps to run social quiz campaigns with your circle on Nexora.',
    images: ['/how-it-works/opengraph-image'],
  },
};

const steps = [
  {
    number: '01 / CREATE',
    title: 'Create with intention',
    summary: 'Build a knowledge test or a playful quiz with flexible question types, visibility rules, and creator-controlled results.',
    details: [
      'Choose single-choice, multiple-select, true/false, or short-text questions—or reuse saved items from your private Creator Question Bank.',
      'Pick your audience setting: Public (in-product discovery), Friends-Only (requires accepted friendship), or Code-Only (invitation code).',
      'Once the first participant starts, campaign questions lock automatically so everyone experiences the exact same set.',
    ],
  },
  {
    number: '02 / CONNECT',
    title: 'Keep your circle close',
    summary: 'Invite friends, organize friend groups, or share an invitation code with the exact audience you intended.',
    details: [
      'Nexora separates mutual friendships from one-way follows, so friends-only campaigns stay protected even if a join code is shared.',
      'Participants complete the quiz inside the distraction-free Eclipse Arena player with clear progress indicators.',
      'Continue the conversation afterward through direct or group messaging with built-in privacy and teen safety controls.',
    ],
  },
  {
    number: '03 / REVEAL',
    title: 'Reveal on your terms',
    summary: 'Participants see their results only when the creator releases them—no answer-by-answer spoilers.',
    details: [
      'Answer keys and private score records stay in a private database schema until your release rule is satisfied.',
      'Release results immediately, after all participants finish, manually, or at a scheduled date and time.',
      'Choose between score-only results, full answer review, or a leaderboard with creator, participant, public, or hidden visibility.',
    ],
  },
];

export default function HowItWorksPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'HowTo',
        name: 'How to create and run a social quiz campaign on Nexora',
        description: metadata.description,
        totalTime: 'PT3M',
        tool: [
          { '@type': 'HowToTool', name: 'Nexora Campaign Forge' },
          { '@type': 'HowToTool', name: 'Nexora Eclipse Arena' },
        ],
        url: canonical,
        step: steps.map((step, index) => ({
          '@type': 'HowToStep',
          position: index + 1,
          name: step.title,
          text: step.summary,
          url: `${canonical}#step-${index + 1}`,
          itemListElement: step.details.map((detail) => ({
            '@type': 'HowToDirection',
            text: detail,
          })),
        })),
      },
      {
        '@type': 'WebPage',
        name: 'How Nexora Works',
        url: canonical,
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'How it works', item: canonical },
        ],
      },
    ],
  };

  return (
    <main className="page-main seo-article-page">
      <JsonLd data={structuredData} />
      <nav className="seo-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">How it works</span>
      </nav>
      <article className="seo-article">
        <header className="seo-article-header">
          <span className="eyebrow">HOW NEXORA WORKS</span>
          <h1 className="display page-title">From one good question to a shared reveal.</h1>
          <p className="seo-lead">Nexora turns quizzes into a three-part social experience: thoughtful creation, intentional circle access, and spoiler-free result reveals.</p>
          <div className="seo-jump-links" aria-label="Step jump links">
            {steps.map((step, index) => (
              <a key={step.number} href={`#step-${index + 1}`} className="tag">{step.number}</a>
            ))}
          </div>
        </header>

        {steps.map((step, index) => (
          <section className="seo-article-section" id={`step-${index + 1}`} key={step.number}>
            <span className="seo-topic-index">{step.number}</span>
            <h2>{step.title}</h2>
            <p><strong>{step.summary}</strong></p>
            {step.details.map((detail) => (
              <p key={detail}>{detail}</p>
            ))}
          </section>
        ))}

        <section className="seo-article-section" aria-labelledby="controls-glance-heading">
          <span className="seo-topic-index">04 / CONTROLS AT A GLANCE</span>
          <h2 id="controls-glance-heading">Campaign visibility &amp; result options</h2>
          <p>Every campaign combines an access setting with a result-release schedule and leaderboard visibility rule:</p>
          <div className="seo-table-wrap">
            <table className="seo-comparison-table">
              <thead>
                <tr>
                  <th scope="col">Control</th>
                  <th scope="col">Available options</th>
                  <th scope="col">Best used for</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Campaign Access</strong></td>
                  <td>Public, Friends-Only, Code-Only</td>
                  <td>Controlling whether discovery is open in-app, limited to accepted friends, or gated by invite code.</td>
                </tr>
                <tr>
                  <td><strong>Result Release</strong></td>
                  <td>Instant, Post-Completion, Manual, Scheduled</td>
                  <td>Preventing spoilers until everyone finishes or until you choose to reveal scores.</td>
                </tr>
                <tr>
                  <td><strong>Review &amp; Leaderboard</strong></td>
                  <td>Score-only, Full review, Leaderboard (Creator, Participants, Public, Hidden)</td>
                  <td>Balancing friendly competition with participant privacy.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="seo-related">
          <h2>Ready to launch your first campaign?</h2>
          <div className="support-contact-row" style={{ marginTop: '1rem' }}>
            <Link href="/login" className="btn btn-primary">Start building free <span aria-hidden="true">↗</span></Link>
            <Link href="/features" className="btn btn-secondary">Explore features</Link>
            <Link href="/topics" className="btn btn-secondary">Read all guides</Link>
          </div>
        </section>
      </article>
    </main>
  );
}
