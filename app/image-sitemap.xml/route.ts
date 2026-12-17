import { absoluteUrl } from '@/lib/site';

function xmlEscape(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

type SitemapImage = {
  url: string;
  title: string;
  caption: string;
};

type PageImageGroup = {
  pageUrl: string;
  images: SitemapImage[];
};

export function GET() {
  const groups: PageImageGroup[] = [
    {
      pageUrl: absoluteUrl('/'),
      images: [
        {
          url: absoluteUrl('/nexora-hero-orbit.webp'),
          title: 'Nexora social quiz campaigns visual',
          caption: 'Violet network sphere with gold orbit rings representing connections and shared quiz campaigns.',
        },
        {
          url: absoluteUrl('/og-nexora.jpg'),
          title: 'Nexora social quiz campaigns',
          caption: 'Nexora — your people, your questions, your moment.',
        },
        {
          url: absoluteUrl('/nexora-mark.webp'),
          title: 'Nexora brand emblem',
          caption: 'Official Nexora brand mark for social quiz campaigns.',
        },
        {
          url: absoluteUrl('/art/campaign-forge.webp'),
          title: 'Nexora Campaign Forge',
          caption: 'Layered quiz cards representing the Nexora campaign builder.',
        },
        {
          url: absoluteUrl('/art/friend-network.webp'),
          title: 'Nexora Friend Circle',
          caption: 'Connected profile nodes representing a friend network and private groups.',
        },
        {
          url: absoluteUrl('/art/result-reveal.webp'),
          title: 'Nexora Controlled Result Reveal',
          caption: 'Gold check mark representing creator-controlled campaign result reveals.',
        },
      ],
    },
    {
      pageUrl: absoluteUrl('/arena'),
      images: [
        {
          url: absoluteUrl('/art/party-room.webp'),
          title: 'Ludo Royal Live Multiplayer',
          caption: 'Play 15×15 Ludo Royal online with Quick Join, Private Invite rooms, and Smart AI.',
        },
        {
          url: absoluteUrl('/art/league-crown.webp'),
          title: 'Pro Chess Arena',
          caption: 'Real-time multiplayer chess powered by chess.js and react-chessboard.',
        },
        {
          url: absoluteUrl('/art/duel-signal.webp'),
          title: 'Connect 4 Duel',
          caption: 'Live 1v1 Connect 4 duel rooms and AI bot play.',
        },
        {
          url: absoluteUrl('/art/daily-pulse.webp'),
          title: 'Daily Word Race',
          caption: 'Daily 5-letter word challenge shared with everyone.',
        },
      ],
    },
    {
      pageUrl: absoluteUrl('/features'),
      images: [
        {
          url: absoluteUrl('/art/eclipse-arena.webp'),
          title: 'Eclipse Arena Quiz Player',
          caption: 'Focused quiz player interface with progress bar and pacing controls.',
        },
        {
          url: absoluteUrl('/art/creator-studio.webp'),
          title: 'Creator Question Studio',
          caption: 'Reusable question bank and campaign creation studio.',
        },
        {
          url: absoluteUrl('/art/question-vault.webp'),
          title: 'Creator Question Vault',
          caption: 'Private, reusable question library for campaign creators.',
        },
        {
          url: absoluteUrl('/art/league-crown.webp'),
          title: 'Results and Leaderboards',
          caption: 'Score-only, full review, and configurable leaderboard visibility.',
        },
        {
          url: absoluteUrl('/art/daily-pulse.webp'),
          title: 'Daily Quiz Pulse',
          caption: 'Scheduled and ongoing social quiz challenges.',
        },
        {
          url: absoluteUrl('/art/duel-signal.webp'),
          title: 'Friend Duel Signal',
          caption: 'Head-to-head friendly quiz challenges.',
        },
        {
          url: absoluteUrl('/art/party-room.webp'),
          title: 'Group Quiz Room',
          caption: 'Shared circle quiz sessions for friend groups.',
        },
      ],
    },
    {
      pageUrl: absoluteUrl('/how-it-works'),
      images: [
        {
          url: absoluteUrl('/art/join-portal.webp'),
          title: 'Join a Nexora Campaign',
          caption: 'Code-only and friends-only campaign entry portal.',
        },
        {
          url: absoluteUrl('/art/community-square.webp'),
          title: 'Nexora Community Square',
          caption: 'In-product discovery for public social quiz challenges.',
        },
      ],
    },
  ];

  const urlBlocks = groups
    .map((group) => {
      const imageEntries = group.images
        .map(
          (image) =>
            `\n    <image:image>\n      <image:loc>${xmlEscape(image.url)}</image:loc>\n      <image:title>${xmlEscape(image.title)}</image:title>\n      <image:caption>${xmlEscape(image.caption)}</image:caption>\n    </image:image>`,
        )
        .join('');
      return `\n  <url>\n    <loc>${xmlEscape(group.pageUrl)}</loc>${imageEntries}\n  </url>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urlBlocks}\n</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
