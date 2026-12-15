import { SEO_TOPICS } from '@/lib/seo-topics';
import { absoluteUrl, SITE_URL } from '@/lib/site';

function xmlEscape(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

export function GET() {
  const updatedAt = '2026-12-10T00:00:00.000Z';
  const items = SEO_TOPICS.map((topic) => `\n    <item>\n      <title>${xmlEscape(topic.title)}</title>\n      <link>${xmlEscape(absoluteUrl(`/topics/${topic.slug}`))}</link>\n      <guid isPermaLink="true">${xmlEscape(absoluteUrl(`/topics/${topic.slug}`))}</guid>\n      <description>${xmlEscape(topic.description)}</description>\n      <category>${xmlEscape(topic.tag)}</category>\n      <pubDate>${new Date(updatedAt).toUTCString()}</pubDate>\n    </item>`).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n    <title>Nexora Guides</title>\n    <link>${xmlEscape(SITE_URL)}</link>\n    <description>Practical guides to social quizzes, quiz campaigns, friendships, community challenges and privacy controls on Nexora.</description>\n    <language>en</language>\n    <lastBuildDate>${new Date(updatedAt).toUTCString()}</lastBuildDate>${items}\n  </channel>\n</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
