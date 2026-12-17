import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { absoluteUrl, languageAlternates, SITE_URL } from '@/lib/site';
import { FaqAccordion, type FaqItem } from './faq-accordion';

const canonical = absoluteUrl('/faq');

export const metadata: Metadata = {
  title: 'Frequently asked questions',
  description: 'Answers to common questions about Nexora accounts, quiz campaign visibility, answer-key privacy, leaderboards, and teen safety.',
  keywords: ['Nexora FAQ', 'quiz campaign help', 'Nexora privacy', 'friend-only quiz', 'leaderboard visibility'],
  alternates: languageAlternates('/faq'),
  openGraph: {
    title: 'Nexora FAQ — Common questions answered',
    description: 'Everything you need to know about creating campaigns, inviting friends, and controlling results on Nexora.',
    url: canonical,
    type: 'website',
    images: [{ url: '/faq/opengraph-image', width: 1200, height: 630, alt: 'Nexora FAQ' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nexora FAQ — Common questions answered',
    description: 'Everything you need to know about creating campaigns, inviting friends, and controlling results on Nexora.',
    images: ['/faq/opengraph-image'],
  },
};

const faqs: FaqItem[] = [
  {
    id: 'getting-started',
    category: 'Getting Started',
    question: 'Is Nexora free to use?',
    answer: 'Yes. Nexora is currently free with no paid subscriptions or in-app purchases. You can create an account, build quiz campaigns, connect with friends, and join challenges at no cost.',
  },
  {
    category: 'Getting Started',
    question: 'Which languages does Nexora support?',
    answer: 'The Nexora interface supports English (EN), Urdu (اردو), and Roman Urdu (ROM). You can switch languages anytime from the header selector.',
  },
  {
    id: 'campaigns-access',
    category: 'Campaigns & Access',
    question: 'What is the difference between public, friends-only, and code-only campaigns?',
    answer: 'Public campaigns appear in in-product community discovery for signed-in members. Friends-only campaigns require an accepted mutual friendship with the creator. Code-only campaigns require an invitation code—and sharing a code never bypasses a friends-only requirement.',
  },
  {
    category: 'Campaigns & Access',
    question: 'Can I edit quiz questions after someone starts playing?',
    answer: 'No. Once the first participant starts an attempt, campaign questions lock automatically so every participant is graded on the exact same question set.',
  },
  {
    category: 'Campaigns & Access',
    question: 'Can I save and reuse my own quiz questions across campaigns?',
    answer: 'Yes. The Creator Question Bank lets you save single-choice, multi-select, true/false, and short-text items in a private owner-only library, search by category, and insert them into new campaigns with fresh option IDs.',
  },
  {
    id: 'results-privacy',
    category: 'Results & Privacy',
    question: 'Can participants inspect network requests to see correct answers early?',
    answer: 'No. Correct answer keys and private scoring records are stored in a private database schema and are omitted from participant-facing attempt payloads until the campaign release rules allow them.',
  },
  {
    category: 'Results & Privacy',
    question: 'How do result release and leaderboard visibility controls work?',
    answer: 'Creators can release results instantly, after all participants finish, manually, or at a scheduled time. Leaderboards can be set to creator-only, participants, public, or hidden.',
  },
  {
    category: 'Results & Privacy',
    question: 'Does Nexora use advertising trackers or analytics cookies?',
    answer: 'No. Nexora uses cookie-free Appwrite Analytics with user-identification disabled and honors browser Do Not Track (DNT) signals by default.',
  },
  {
    id: 'safety-accounts',
    category: 'Safety & Accounts',
    question: 'How does Nexora protect teen accounts?',
    answer: 'Nexora is intended for users aged 13 and older. Accounts for members aged 13–17 apply stricter default messaging restrictions enforced at both the application and database levels.',
  },
  {
    category: 'Safety & Accounts',
    question: 'Are my private campaigns, profile, or messages indexed by Google?',
    answer: 'No. Private, authenticated routes such as /dashboard, /campaigns, /messages, /friends, /profile, and /community are disallowed in robots.txt and carry X-Robots-Tag noindex headers.',
  },
  {
    category: 'Safety & Accounts',
    question: 'What happens when a member reports a campaign or message?',
    answer: 'Authenticated members can submit reports directly through the built-in report dialog. Reports are logged for safety review without exposing private answer keys or unrelated user data.',
  },
  {
    category: 'Safety & Accounts',
    question: 'How can I request account data access or deletion?',
    answer: 'Email Waheed786dar@gmail.com from the email address associated with your Nexora account and describe your request. See our Privacy Policy for full details.',
  },
];

export default function FaqPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'FAQPage',
        name: 'Nexora Frequently Asked Questions',
        url: canonical,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: faqs.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'FAQ', item: canonical },
        ],
      },
    ],
  };

  return (
    <main className="page-main seo-article-page">
      <JsonLd data={structuredData} />
      <nav className="seo-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">FAQ</span>
      </nav>
      <article className="seo-article">
        <header className="seo-article-header">
          <span className="eyebrow">FREQUENTLY ASKED QUESTIONS</span>
          <h1 className="display page-title">Clear answers about Nexora.</h1>
          <p className="seo-lead">Everything you need to know about quiz campaigns, friend circles, result reveals, and how Nexora protects your privacy.</p>
        </header>

        <FaqAccordion items={faqs} />

        <section className="seo-related">
          <h2>Still have a question?</h2>
          <div className="support-contact-row" style={{ marginTop: '1rem' }}>
            <Link href="/support" className="btn btn-primary">Contact support <span aria-hidden="true">↗</span></Link>
            <Link href="/topics" className="btn btn-secondary">Read topic guides</Link>
            <Link href="/features" className="btn btn-secondary">Explore features</Link>
          </div>
        </section>
      </article>
    </main>
  );
}
