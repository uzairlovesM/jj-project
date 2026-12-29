import { SEO_TOPICS } from '@/lib/seo-topics';
import { absoluteUrl, DEFAULT_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL, SUPPORT_EMAIL } from '@/lib/site';

export function GET() {
  const topicLines = SEO_TOPICS.map(
    (topic) => `- [${topic.title}](${absoluteUrl(`/topics/${topic.slug}`)}): ${topic.description}`,
  ).join('\n');

  const content = `# ${SITE_NAME} — ${SITE_TAGLINE} & Live Multiplayer Arena

> ${DEFAULT_DESCRIPTION}

Nexora (official web app at ${SITE_URL}) is a free, installable Progressive Web App (PWA) combining **social quiz campaigns**, **friend circles**, **real-time encrypted messaging**, and **browser games** (Ludo Royal, Pro Chess, Connect 4 Duel, Daily Word Race, Memory Matrix, and Reflex Orb). It is distinct from unrelated companies or cryptocurrency tokens that also use the name "Nexora".

## Live Multiplayer Arena & Arcade (Play Free in Browser)
- [Pro Arcade (Ready-Made Games)](${absoluteUrl('/arena/arcade')}): Play 74+ MIT-licensed Moddable Chess variants with 5 AI levels and live themes, official Lichess Daily Puzzles, and live Grandmaster TV.
- [Nexora Arena Lobby](${absoluteUrl('/arena')}): Quick Join matchmaking, open public rooms, private 6-character invite codes, and live game stats.
- [Ludo Royal](${absoluteUrl('/arena/ludo')}): Classic 15×15 board with 3D tumbling dice, real-time 1v1 multiplayer (server-verified dice), Private Invite links, 3 Smart AI bots, and 2P/4P local pass-and-play.
- [Pro Chess Arena](${absoluteUrl('/arena/chess')}): Full-rule chess powered by chess.js and react-chessboard with real-time multiplayer, auto board orientation, tactical Smart AI, move history, and undo.
- [Connect 4 Duel](${absoluteUrl('/arena/connect-4')}): Live 1v1 duels with turn timers, rematch, and Smart AI.
- [Daily Word Race](${absoluteUrl('/arena/word-race')}): One shared 5-letter word challenge every day solvable in 6 tries with shareable results.
- [Memory Matrix](${absoluteUrl('/arena/memory-matrix')}): Pattern-precision arcade scaling from 3×3 to 6×6 grids with Classic, Blitz, and Zen modes, shields, streak multipliers, and saved high scores.
- [Reflex Orb](${absoluteUrl('/arena/reflex-orb')}): High-speed 30-second reaction arena with Gold orbs, Prism time bonuses (+1s), Shadow Decoys, live average ms tracking, and peak combo multipliers.

## Core Public Pages
- [Home](${SITE_URL}): Overview of Nexora social quiz campaigns, live multiplayer Arena, interactive sample quiz, and workflow.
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
- [Image Sitemap](${absoluteUrl('/image-sitemap.xml')})
`;

  return new Response(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
