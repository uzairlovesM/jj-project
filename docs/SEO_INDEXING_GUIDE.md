# Nexora — SEO and Search Console Setup (V7)

Canonical origin: `https://nexora-xi-pied.vercel.app`

## What this release publishes

Public, indexable pages:

- `/`
- `/topics`
- `/topics/social-quiz-platform`
- `/topics/quiz-campaigns`
- `/topics/friend-quiz`
- `/topics/community-challenges`
- `/topics/quiz-results-and-leaderboards`
- `/topics/private-results`
- `/support`
- `/privacy`
- `/terms`

The regular sitemap is served at `/sitemap.xml`. Public image discovery is served at `/image-sitemap.xml`. Robots instructions are served at `/robots.txt`. Topic-guide syndication is served at `/rss.xml`.

## Private routes intentionally excluded

`/api/`, `/auth`, `/login`, `/dashboard`, `/messages`, `/friends`, `/notifications`, `/onboarding`, `/settings`, `/profile`, `/campaigns`, `/community`, and `/join` are disallowed in robots.txt. The Proxy also sends `X-Robots-Tag: noindex, nofollow, noarchive` for these route roots.

These routes require authentication or return personal/member-specific information. Do not make them crawlable simply to increase indexed URL count. If the product later adds genuinely public campaign or profile pages, build a separate public read-only route with the corresponding RLS rules, canonical URL, metadata and tests before adding it to the sitemap.

## Post-deployment steps

1. Deploy this source to the canonical Vercel project and verify that `/robots.txt`, `/sitemap.xml`, `/image-sitemap.xml`, `/rss.xml`, `/topics` and all six topic URLs return HTTP 200.
2. Open Google Search Console and select the URL-prefix property `https://nexora-xi-pied.vercel.app/`. The supplied source archive already contains `public/googlecf8169c152969783.html`; after deployment it should be reachable at `/googlecf8169c152969783.html` if this is the verification token for the property you control. Do not delete or rewrite it unless Search Console tells you to use another verification method.
3. In Search Console → Sitemaps, submit `sitemap.xml`. Google can also discover the image sitemap through the `Sitemap:` entries in robots.txt.
4. Use URL Inspection for the homepage and `/topics`, run the live test, and request indexing. For the other public pages, rely on the sitemap first; request individual indexing only when there is a specific reason.
5. Recheck Page indexing, HTTPS, Core Web Vitals, and image indexing after the crawler has revisited the site. Review actual Search Console query, impression, click and position data before changing titles or copy.

## Important limits

Code cannot guarantee indexing, ranking position, traffic, or a specific indexing date. A sitemap helps search engines discover canonical URLs; it is not a ranking guarantee. Rankings depend on relevance, content quality, competition, links, site reputation and other external signals. The 6 guides are intentionally factual descriptions of existing Nexora behaviour, not fabricated reviews, testimonials, usage figures or feature claims.

`meta keywords` are included only as descriptive metadata; do not treat them as a ranking shortcut. Do not add keyword-stuffed copy, doorway pages, fake structured data, or private account URLs to the sitemap.

## Technical implementation

- `lib/site.ts`: canonical origin and absolute URL helper.
- `app/robots.ts`: crawler rules and both sitemap locations.
- `app/sitemap.ts`: public HTML routes and six topic guides only.
- `app/image-sitemap.xml/route.ts`: hero and Open Graph image entries.
- `app/rss.xml/route.ts`: feed for the editorial topic guides.
- `app/topics/page.tsx`, `app/topics/[slug]/page.tsx`, `lib/seo-topics.ts`: topic index, detail pages, tags, canonical metadata, internal links, breadcrumbs and JSON-LD.
- `components/json-ld.tsx`: JSON-LD serialization with `<` escaping and CSP nonce.
- `app/layout.tsx`: canonical root metadata, Open Graph/Twitter card, organization/site/app structured data, app icons, skip link, and Supabase preconnect.
- `lib/supabase/middleware.ts`: per-request nonce CSP and noindex response headers for private routes.

## Update protocol

When the domain changes, update `SITE_URL` in `lib/site.ts`, the Google Search Console property, OAuth callback allow-list, and deployment environment variables. When a topic guide changes materially, update the `lastModified` date in `app/sitemap.ts` and `app/rss.xml/route.ts`. Keep canonical URLs and sitemap entries in sync.
