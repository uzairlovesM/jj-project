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

  const content = `# ${SITE_NAME} — ${SITE_TAGLINE} & Live Multiplayer Arena (Full Reference)

Canonical URL: ${SITE_URL}
Support Email: ${SUPPORT_EMAIL}
Languages Supported in UI: English (EN), Urdu (اردو), Roman Urdu (ROM)
Pricing: 100% free (no paid subscriptions, no credit card required)
Platform Type: Installable Progressive Web App (PWA) built with Next.js, React, Supabase Realtime, and Appwrite

## Identity & Disambiguation
Nexora (${SITE_URL}) is a **social quiz campaign platform and real-time multiplayer gaming web app**. It is NOT a cryptocurrency token, logistics enterprise, or software consultancy using the name "Nexora". Its purpose is helping friends, creators, and communities create structured quiz campaigns, connect via mutual friendships or one-way follows, message safely, and play live multiplayer board/strategy games together in the browser.

## Platform Overview
${DEFAULT_DESCRIPTION}

## Public Pages
- Home: ${SITE_URL}
- Live Multiplayer Arena: ${absoluteUrl('/arena')}
- Ludo Royal (15×15 Online & AI): ${absoluteUrl('/arena/ludo')}
- Pro Chess Arena (chess.js Online & AI): ${absoluteUrl('/arena/chess')}
- Connect 4 Duel (1v1 Live & AI): ${absoluteUrl('/arena/connect-4')}
- Daily Word Race (5-letter Daily Challenge): ${absoluteUrl('/arena/word-race')}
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
1. **Live Multiplayer Arena**: Play real-time **Ludo Royal** (15×15 classic board with 3D tumbling dice, server-verified rolls, captures, Quick Join, private invite links, 3 Smart AI bots, and 2P/4P local modes), **Pro Chess Arena** (powered by open-source chess.js + react-chessboard with server-validated moves, auto orientation, tactical Smart AI, and move history), **Connect 4 Duel**, and **Daily Word Race**.
2. **Campaign Forge & Creator Question Bank**: Build single-choice, multi-select, true/false, and short-text quiz campaigns. Save reusable questions in a private creator library with fresh option IDs per campaign. Questions lock automatically after the first participant begins.
3. **Granular Access Controls**: Choose between Public (in-product discovery), Friends-Only (requires mutual accepted friendship; join codes cannot bypass), and Code-Only (invitation code access).
4. **Controlled Result Reveals**: Release results immediately, after all participants finish, manually, or on a schedule. Choose score-only, full review, or configurable leaderboard visibility (creator, participants, public, or hidden).
5. **Private Answer Key Architecture**: Answer keys and participant scores are stored in a private database schema and never leaked in participant-facing attempt payloads.
6. **Privacy-Aware Social Circles & Messaging**: Public profiles with open friend policy allow instant friend connections; private or friends-of-friends profiles send approval requests with live notifications. Includes friend groups and direct/group messaging with stricter defaults for teen accounts (ages 13–17).
7. **Installable PWA & Real-Time Alerts**: Supports Home Screen installation on Android/Chrome/iOS with app shortcuts, live Web Push notifications (zero stale offline cache), App Badging API unread counts, and Screen Wake Lock during active Arena matches.
8. **Cookie-Free Privacy-Respecting Analytics**: Built with Appwrite Analytics without tracking cookies, respecting browser Do Not Track (DNT).

## Core Platform FAQs
- **What is Nexora used for?** Creating and sharing social quiz campaigns, connecting with friends in private circles, and playing live multiplayer games (Ludo Royal, Pro Chess, Connect 4, and Daily Word Race) directly in the browser.
- **Is Nexora free to use?** Yes, Nexora is 100% free with no paid subscriptions or credit card required.
- **Which languages does Nexora support?** English (EN), Urdu (اردو), and Roman Urdu (ROM).
- **Can participants inspect network requests to see correct answers early?** No. Answer keys and private scores are stored in a private database schema and omitted from participant payloads until release rules allow.
- **Are Nexora multiplayer games fair?** Yes. Ludo dice rolls and chess moves are validated server-side with strict turn ownership, room codes, and real-time sync.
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
