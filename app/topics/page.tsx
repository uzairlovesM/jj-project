import type { Metadata } from 'next';
import Link from 'next/link';
import { SEO_TOPICS } from '@/lib/seo-topics';
import { absoluteUrl, DEFAULT_DESCRIPTION, languageAlternates, SITE_URL } from '@/lib/site';
import { JsonLd } from '@/components/json-ld';

type TopicsPageProps = {
  searchParams?: Promise<{ q?: string }>;
};

export async function generateMetadata({ searchParams }: TopicsPageProps): Promise<Metadata> {
  const resolved = searchParams ? await searchParams : {};
  const query = typeof resolved.q === 'string' ? resolved.q.trim() : '';

  return {
    title: query ? `Topics matching "${query}"` : 'Topics & guides',
    description: DEFAULT_DESCRIPTION,
    alternates: languageAlternates('/topics'),
    robots: query ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: 'Nexora topics and guides',
      description: 'Explore social quizzes, campaign creation, friends, community challenges and result controls on Nexora.',
      url: absoluteUrl('/topics'),
      type: 'website',
      images: [{ url: '/topics/opengraph-image', width: 1200, height: 630, alt: 'Nexora topics and guides' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Nexora topics and guides',
      description: 'Explore social quizzes, campaign creation, friends, community challenges and result controls on Nexora.',
      images: ['/topics/opengraph-image'],
    },
  };
}

export default async function TopicsPage({ searchParams }: TopicsPageProps) {
  const resolved = searchParams ? await searchParams : {};
  const rawQuery = typeof resolved.q === 'string' ? resolved.q.trim() : '';
  const needle = rawQuery.toLowerCase();

  const filteredTopics = needle
    ? SEO_TOPICS.filter((topic) => {
        const haystack = [
          topic.title,
          topic.tag,
          topic.description,
          topic.intro,
          ...topic.sections.flatMap((s) => [s.heading, ...s.paragraphs]),
          ...topic.faqs.flatMap((f) => [f.question, f.answer]),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(needle);
      })
    : SEO_TOPICS;

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'Nexora topics and guides',
        description: DEFAULT_DESCRIPTION,
        url: absoluteUrl('/topics'),
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: SEO_TOPICS.map((topic, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: topic.title,
            url: absoluteUrl(`/topics/${topic.slug}`),
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Topics & Guides', item: absoluteUrl('/topics') },
        ],
      },
    ],
  };

  return (
    <main className="page-main seo-hub">
      <JsonLd data={structuredData} />
      <nav className="seo-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Topics &amp; guides</span>
      </nav>
      <section className="seo-hub-hero">
        <span className="eyebrow">EXPLORE NEXORA</span>
        <h1 className="display page-title">Questions worth sharing.</h1>
        <p className="seo-lead">Guides to social quizzes, campaign creation, friend challenges and the privacy controls that shape every Nexora experience.</p>

        <form action="/topics" method="get" role="search" className="seo-search-form">
          <label htmlFor="topics-search-input" className="sr-only">Search Nexora guides</label>
          <input
            id="topics-search-input"
            type="search"
            name="q"
            defaultValue={rawQuery}
            placeholder="Search guides (e.g. leaderboard, friends-only, privacy)…"
            className="input"
          />
          <button type="submit" className="btn btn-primary">Search</button>
          {rawQuery ? <Link href="/topics" className="btn btn-secondary">Clear</Link> : null}
        </form>

        {rawQuery ? (
          <p className="seo-search-status" role="status">
            Showing {filteredTopics.length} {filteredTopics.length === 1 ? 'guide' : 'guides'} for “{rawQuery}”.
          </p>
        ) : null}

        <div className="seo-tag-cloud" aria-label="Nexora topic tags">
          {SEO_TOPICS.map((topic) => <Link className="tag" href={`/topics/${topic.slug}`} key={topic.slug}>{topic.tag}</Link>)}
        </div>
      </section>

      {filteredTopics.length > 0 ? (
        <section className="seo-topic-grid" aria-label="Nexora topic guides">
          {filteredTopics.map((topic, index) => (
            <article className="seo-topic-card" key={topic.slug}>
              <span className="seo-topic-index">{String(index + 1).padStart(2, '0')} / GUIDE</span>
              <span className="tag">{topic.tag}</span>
              <h2><Link href={`/topics/${topic.slug}`}>{topic.title}</Link></h2>
              <p>{topic.description}</p>
              <Link className="seo-topic-link" href={`/topics/${topic.slug}`}>Read guide <span aria-hidden="true">↗</span></Link>
            </article>
          ))}
        </section>
      ) : (
        <section className="panel panel-pad" style={{ marginTop: '1.5rem' }}>
          <h2>No matching guides found</h2>
          <p className="muted">Try a broader keyword like “quiz”, “friends”, “leaderboard”, or “privacy”, or browse all guides below.</p>
          <div className="support-contact-row" style={{ marginTop: '1rem' }}>
            <Link href="/topics" className="btn btn-primary">Show all guides</Link>
            <Link href="/faq" className="btn btn-secondary">Browse FAQ</Link>
          </div>
        </section>
      )}

      <section className="seo-bottom-note panel panel-pad">
        <span className="eyebrow">A NOTE ON PRIVACY</span>
        <h2>Public guides. Private account spaces.</h2>
        <p>These guides explain Nexora features without exposing member profiles, private campaigns, messages or account data to search engines. Read the <Link href="/privacy">Privacy Policy</Link> or <Link href="/faq">FAQ</Link> for information about data and privacy controls.</p>
      </section>
    </main>
  );
}
