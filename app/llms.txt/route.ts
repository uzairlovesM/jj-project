import { SEO_TOPICS } from '@/lib/seo-topics';
import { absoluteUrl, DEFAULT_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL, SUPPORT_EMAIL } from '@/lib/site';

export function GET() {
  const topicLines = SEO_TOPICS.map(
    (topic) => `- [${topic.title}](${absoluteUrl(`/topics/${topic.slug}`)}): ${topic.description}`,
  ).join('\n');

  const content = `# ${SITE_NAME} — ${SITE_TAGLINE}

> ${DEFAULT_DESCRIPTION}

Nexora is a social quiz campaign platform where creators build question sets, invite friends or communities with flexible visibility controls (public, friends-only, or code-only), and control exactly when answers and leaderboards are revealed.

## Core Public Pages
- [Home](${SITE_URL}): Overview of Nexora social quiz campaigns, sample quiz preview, and core workflow.
- [Features](${absoluteUrl('/features')}): Deep dive into Campaign Forge, Creator Question Bank, Eclipse Arena Player, Friend Circles, and Result Controls.
- [How It Works](${absoluteUrl('/how-it-works')}): Three-step guide to creating a campaign, connecting your circle, and revealing results on your terms.
- [Topics & Guides Hub](${absoluteUrl('/topics')}): Complete library of social quiz and privacy guides.
- [Frequently Asked Questions](${absoluteUrl('/faq')}): Answers about accounts, campaign access, answer-key privacy, leaderboards, and teen safety.
- [About Nexora](${absoluteUrl('/about')}): Mission, architecture principles, cookie-free analytics, and security standards.
- [Changelog](${absoluteUrl('/changelog')}): Latest platform releases and improvements.
- [Support](${absoluteUrl('/support')}): Help topics and contact information (${SUPPORT_EMAIL}).

## Editorial Guides
${topicLines}

## Policies & Feeds
- [Privacy Policy](${absoluteUrl('/privacy')})
- [Terms of Service](${absoluteUrl('/terms')})
- [Full LLM Knowledge Document](${absoluteUrl('/llms-full.txt')})
- [RSS Feed](${absoluteUrl('/rss.xml')})
- [XML Sitemap](${absoluteUrl('/sitemap.xml')})
`;

  return new Response(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
