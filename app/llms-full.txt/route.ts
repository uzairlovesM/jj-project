import { SEO_TOPICS } from '@/lib/seo-topics';
import { absoluteUrl, DEFAULT_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL, SUPPORT_EMAIL } from '@/lib/site';

export function GET() {
  const guidesBody = SEO_TOPICS.map((topic) => {
    const sections = topic.sections
      .map((s) => `### ${s.heading}\n${s.paragraphs.join('\n\n')}`)
      .join('\n\n');
    const faqs = topic.faqs
      .map((f) => `- **Q: ${f.question}**\n  A: ${f.answer}`)
      .join('\n');

    return `## ${topic.title}
URL: ${absoluteUrl(`/topics/${topic.slug}`)}
Category: ${topic.tag}
Summary: ${topic.description}

${topic.intro}

${sections}

### Frequently Asked Questions
${faqs}`;
  }).join('\n\n---\n\n');

  const content = `# ${SITE_NAME} — ${SITE_TAGLINE} (Full Reference)

Canonical URL: ${SITE_URL}
Support Email: ${SUPPORT_EMAIL}
Languages Supported in UI: English (EN), Urdu (اردو), Roman Urdu (ROM)

## Platform Overview
${DEFAULT_DESCRIPTION}

## Public Pages
- Home: ${SITE_URL}
- Features: ${absoluteUrl('/features')}
- How It Works: ${absoluteUrl('/how-it-works')}
- Topics & Guides Hub (Searchable): ${absoluteUrl('/topics')}
- Frequently Asked Questions: ${absoluteUrl('/faq')}
- About Nexora: ${absoluteUrl('/about')}
- Changelog: ${absoluteUrl('/changelog')}
- Support: ${absoluteUrl('/support')}
- Privacy Policy: ${absoluteUrl('/privacy')}
- Terms of Service: ${absoluteUrl('/terms')}

### Key Capabilities
1. **Campaign Forge & Creator Question Bank**: Build single-choice, multi-select, true/false, and short-text quiz campaigns. Save reusable questions in a private creator library with fresh option IDs per campaign. Questions lock automatically after the first participant begins.
2. **Granular Access Controls**: Choose between Public (in-product discovery), Friends-Only (requires mutual accepted friendship; join codes cannot bypass), and Code-Only (invitation code access).
3. **Controlled Result Reveals**: Release results immediately, after all participants finish, manually, or on a schedule. Choose score-only, full review, or configurable leaderboard visibility (creator, participants, public, or hidden).
4. **Private Answer Key Architecture**: Answer keys and participant scores are stored in a private database schema and never leaked in participant-facing attempt payloads.
5. **Social Circles & Messaging**: Mutual friendships, one-way follows, friend groups, and direct/group messaging with stricter default privacy for teen accounts (ages 13–17).
6. **Cookie-Free Privacy-Respecting Analytics**: Built with Appwrite Analytics without tracking cookies, respecting browser Do Not Track (DNT).

## Core Platform FAQs
- **Is Nexora free to use?** Yes, Nexora is free with no paid subscriptions or in-app purchases.
- **Which languages does Nexora support?** English (EN), Urdu (اردو), and Roman Urdu (ROM).
- **Can participants inspect network requests to see correct answers early?** No. Answer keys and private scores are stored in a private database schema and omitted from participant payloads until release rules allow.
- **How does Nexora protect teen accounts?** Accounts for ages 13–17 apply stricter default messaging restrictions enforced at both application and database levels.
- **Are private campaigns, profiles, or messages indexed by Google?** No. All authenticated routes are disallowed in robots.txt and carry X-Robots-Tag noindex headers.

---

${guidesBody}
`;

  return new Response(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
