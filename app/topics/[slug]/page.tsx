import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/json-ld';
import { getSeoTopic, SEO_TOPICS } from '@/lib/seo-topics';
import { absoluteUrl } from '@/lib/site';

type TopicPageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return SEO_TOPICS.map((topic) => ({ slug: topic.slug }));
}

export async function generateMetadata({ params }: TopicPageProps): Promise<Metadata> {
  const { slug } = await params;
  const topic = getSeoTopic(slug);
  if (!topic) return { title: 'Topic not found', robots: { index: false, follow: false } };

  const canonical = absoluteUrl(`/topics/${topic.slug}`);
  return {
    title: topic.title,
    description: topic.description,
    keywords: [topic.tag, 'Nexora', 'social quizzes', 'quiz campaigns'],
    alternates: { canonical },
    openGraph: {
      title: topic.title,
      description: topic.description,
      url: canonical,
      type: 'article',
      images: [{ url: '/og-nexora.jpg', width: 1200, height: 630, alt: `Nexora guide: ${topic.tag}` }],
    },
    twitter: {
      card: 'summary_large_image',
      title: topic.title,
      description: topic.description,
      images: ['/og-nexora.jpg'],
    },
  };
}

export default async function TopicDetailPage({ params }: TopicPageProps) {
  const { slug } = await params;
  const topic = getSeoTopic(slug);
  if (!topic) notFound();

  const canonical = absoluteUrl(`/topics/${topic.slug}`);
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: topic.title,
    description: topic.description,
    url: canonical,
    isPartOf: { '@type': 'WebSite', name: 'Nexora', url: absoluteUrl('/') },
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: 'Topics', item: absoluteUrl('/topics') },
        { '@type': 'ListItem', position: 3, name: topic.tag, item: canonical },
      ],
    },
  };

  const related = topic.related.map((relatedSlug) => getSeoTopic(relatedSlug)).filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <main className="page-main seo-article-page">
      <JsonLd data={structuredData} />
      <nav className="seo-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><span aria-hidden="true">/</span><Link href="/topics">Topics</Link><span aria-hidden="true">/</span><span aria-current="page">{topic.tag}</span>
      </nav>
      <article className="seo-article">
        <header className="seo-article-header">
          <span className="eyebrow">NEXORA GUIDE</span>
          <span className="tag">{topic.tag}</span>
          <h1 className="display page-title">{topic.title}</h1>
          <p className="seo-lead">{topic.intro}</p>
        </header>
        {topic.sections.map((section) => (
          <section className="seo-article-section" key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
        ))}
        <section className="seo-faq" aria-labelledby="seo-faq-heading">
          <h2 id="seo-faq-heading">Frequently asked questions</h2>
          {topic.faqs.map((faq) => (
            <article className="seo-faq-item" key={faq.question}>
              <h3>{faq.question}</h3>
              <p>{faq.answer}</p>
            </article>
          ))}
        </section>
        <section className="seo-related" aria-labelledby="seo-related-heading">
          <h2 id="seo-related-heading">Related topics</h2>
          <div className="seo-tag-cloud">
            {related.map((item) => <Link href={`/topics/${item.slug}`} className="tag" key={item.slug}>{item.tag}</Link>)}
          </div>
          <Link href="/topics" className="btn btn-secondary">Explore all topics</Link>
        </section>
      </article>
    </main>
  );
}
