import { SEO_TOPICS } from '@/lib/seo-topics';
import { absoluteUrl, LAST_CONTENT_UPDATE, SITE_URL } from '@/lib/site';

function xmlEscape(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

export function GET() {
  const updatedAt = LAST_CONTENT_UPDATE;
  const pubDate = new Date(updatedAt).toUTCString();
  const selfUrl = absoluteUrl('/rss.xml');

  const topicItems = SEO_TOPICS.map(
    (topic) =>
      `\n    <item>\n      <title>${xmlEscape(topic.title)}</title>\n      <link>${xmlEscape(absoluteUrl(`/topics/${topic.slug}`))}</link>\n      <guid isPermaLink="true">${xmlEscape(absoluteUrl(`/topics/${topic.slug}`))}</guid>\n      <description>${xmlEscape(topic.description)}</description>\n      <category>${xmlEscape(topic.tag)}</category>\n      <pubDate>${pubDate}</pubDate>\n    </item>`,
  ).join('');

  const staticFeedItems = [
    {
      title: 'Nexora Platform Features & Eclipse Arena Tour',
      url: absoluteUrl('/features'),
      description: 'Explore Campaign Forge, Creator Question Bank, friend circles, and creator-controlled result reveals.',
      category: 'Features',
    },
    {
      title: 'How Nexora Works: Create, Connect, Reveal',
      url: absoluteUrl('/how-it-works'),
      description: 'Step-by-step guide to launching a social quiz campaign, inviting your circle, and releasing results.',
      category: 'Guide',
    },
    {
      title: 'Nexora Changelog & Latest Releases',
      url: absoluteUrl('/changelog'),
      description: 'Track platform updates including Eclipse Arena UI, Creator Question Bank, and SEO/privacy hardening.',
      category: 'Changelog',
    },
  ]
    .map(
      (item) =>
        `\n    <item>\n      <title>${xmlEscape(item.title)}</title>\n      <link>${xmlEscape(item.url)}</link>\n      <guid isPermaLink="true">${xmlEscape(item.url)}</guid>\n      <description>${xmlEscape(item.description)}</description>\n      <category>${xmlEscape(item.category)}</category>\n      <pubDate>${pubDate}</pubDate>\n    </item>`,
    )
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title>Nexora Guides &amp; Updates</title>\n    <link>${xmlEscape(SITE_URL)}</link>\n    <atom:link href="${xmlEscape(selfUrl)}" rel="self" type="application/rss+xml" />\n    <description>Practical guides to social quizzes, quiz campaigns, friendships, community challenges and privacy controls on Nexora.</description>\n    <language>en</language>\n    <lastBuildDate>${pubDate}</lastBuildDate>\n    <image>\n      <url>${xmlEscape(absoluteUrl('/icon-192.png'))}</url>\n      <title>Nexora Guides &amp; Updates</title>\n      <link>${xmlEscape(SITE_URL)}</link>\n    </image>${topicItems}${staticFeedItems}\n  </channel>\n</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
