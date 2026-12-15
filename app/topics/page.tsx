import type { Metadata } from 'next';
import Link from 'next/link';
import { SEO_TOPICS } from '@/lib/seo-topics';
import { absoluteUrl, DEFAULT_DESCRIPTION } from '@/lib/site';
import { JsonLd } from '@/components/json-ld';

export const metadata: Metadata = {
  title: 'Topics & tags',
  description: DEFAULT_DESCRIPTION,
  alternates: { canonical: absoluteUrl('/topics') },
  openGraph: {
    title: 'Nexora topics and guides',
    description: 'Explore social quizzes, campaign creation, friends, community challenges and result controls on Nexora.',
    url: absoluteUrl('/topics'),
    type: 'website',
    images: [{ url: '/og-nexora.jpg', width: 1200, height: 630, alt: 'Nexora — social quiz campaigns' }],
  },
  twitter: { card: 'summary_large_image', title: 'Nexora topics and guides', description: 'Explore social quizzes, campaign creation, friends, community challenges and result controls on Nexora.', images: ['/og-nexora.jpg'] },
};

export default function TopicsPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Nexora topics and guides',
    description: DEFAULT_DESCRIPTION,
    url: absoluteUrl('/topics'),
    isPartOf: { '@type': 'WebSite', name: 'Nexora', url: absoluteUrl('/') },
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: SEO_TOPICS.map((topic, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: topic.title,
        url: absoluteUrl(`/topics/${topic.slug}`),
      })),
    },
  };

  return (
    <main className="page-main seo-hub">
      <JsonLd data={structuredData} />
      <section className="seo-hub-hero">
        <span className="eyebrow">EXPLORE NEXORA</span>
        <h1 className="display page-title">Questions worth sharing.</h1>
        <p className="seo-lead">Guides to social quizzes, campaign creation, friend challenges and the privacy controls that shape every Nexora experience.</p>
        <div className="seo-tag-cloud" aria-label="Nexora topic tags">
          {SEO_TOPICS.map((topic) => <Link className="tag" href={`/topics/${topic.slug}`} key={topic.slug}>{topic.tag}</Link>)}
        </div>
      </section>
      <section className="seo-topic-grid" aria-label="Nexora topic guides">
        {SEO_TOPICS.map((topic, index) => (
          <article className="seo-topic-card" key={topic.slug}>
            <span className="seo-topic-index">{String(index + 1).padStart(2, '0')} / GUIDE</span>
            <span className="tag">{topic.tag}</span>
            <h2><Link href={`/topics/${topic.slug}`}>{topic.title}</Link></h2>
            <p>{topic.description}</p>
            <Link className="seo-topic-link" href={`/topics/${topic.slug}`}>Read guide <span aria-hidden="true">↗</span></Link>
          </article>
        ))}
      </section>
      <section className="seo-bottom-note panel panel-pad">
        <span className="eyebrow">A NOTE ON PRIVACY</span>
        <h2>Public guides. Private account spaces.</h2>
        <p>These guides explain Nexora features without exposing member profiles, private campaigns, messages or account data to search engines. Read the <Link href="/privacy">Privacy Policy</Link> for information about data and privacy controls.</p>
      </section>
    </main>
  );
}
