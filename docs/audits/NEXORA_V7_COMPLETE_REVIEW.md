# Nexora V7 — Full uploaded-project and PageSpeed review

Date: 10 December 2026  
Canonical production target: `https://nexora-xi-pied.vercel.app`

## Input packages reviewed

- `jj-project.zip`: 211 ZIP entries, 145 files. Contains 43 TSX files, 32 TypeScript files, 12 MJS scripts/tests, 13 SQL migrations, 19 Markdown files, asset/font files, a nested reference ZIP and deployment metadata.
- `bugs.zip`: 9 PNG screenshots. All 9 are PageSpeed Insights captures for the canonical Nexora URL.
- The project source files, migration history, configuration, test files, local reference guides and full master website brief were inspected. The PageSpeed screenshots were viewed as a set and individually; they are performance/accessibility/SEO reports, not nine independent application screenshots.

## PageSpeed evidence from the supplied screenshots

The supplied baseline reports show approximately:

| Audit | Baseline evidence |
|---|---:|
| Mobile Performance | 91, then 93 in the later capture |
| Accessibility | 98 |
| Best Practices | 100 |
| SEO | 100 |
| LCP | 3.5 s, later 3.2 s |
| FCP | 0.9 s |
| TBT | 60 ms, later 40 ms |
| CLS | 0 |
| Speed Index | 1.8 s, later 1.4 s |

Reported opportunities/findings included: hero LCP image without high fetch priority, render-blocking CSS, an approximately 805 ms then 503 ms dependency chain, no preconnect candidate, legacy/unused JS, one long task, homepage heading-order issue, and a script CSP using `unsafe-inline` without Trusted Types enforcement.

These are baseline screenshots. No new Lighthouse/PageSpeed run was performed after the V7 code changes, so no improved score is claimed.

## Implemented source changes

### Crawlability and indexing

- Added a canonical origin constant and absolute URL helper for `https://nexora-xi-pied.vercel.app`.
- Added generated `robots.txt` with a public allow rule, explicit exclusions for authenticated/member routes, and both regular and image sitemap declarations.
- Added `sitemap.xml` for the homepage, topic hub, six editorial topic pages, support, privacy and terms only.
- Added `image-sitemap.xml` for the existing hero and Open Graph images.
- Added `rss.xml` with the six topic guides and linked it as an alternate feed.
- Added `/topics` as an editorial hub and `/topics/[slug]` as six crawlable topic guides with unique titles/descriptions, canonical URLs, breadcrumb links, related topic tags and JSON-LD.
- Kept `/tags` as a permanent redirect to `/topics`.
- Kept authenticated, personalized and API routes out of the sitemap; robots.txt disallows them and the Proxy sends `X-Robots-Tag: noindex, nofollow, noarchive`.
- Added organization, website and web-application JSON-LD using existing product features only. JSON is escaped against closing-script injection and receives the nonce from the request CSP.
- Added homepage and page-level canonical/Open Graph/Twitter metadata; kept the supplied Google Search Console verification HTML asset.

### Performance and accessibility changes related to screenshots

- Changed the homepage's LCP hero image from `priority` to the Next 16 `preload` property.
- Removed the GSAP-only homepage reveal implementation and removed its now-unused package dependency. The homepage content is visible in the initial HTML/render; native scroll-timeline motion is progressive enhancement only and respects reduced-motion.
- Fixed the homepage sample question's heading level so it no longer inserts an `h3` between the main `h1` and section `h2` hierarchy.
- Added a skip-to-content link.
- Added a Supabase origin preconnect based on the configured public Supabase URL.
- Replaced a static unsafe-inline script CSP with a per-request nonce-based CSP, `strict-dynamic`, Trusted Types enforcement and explicit policy names. Style inline allowances remain because the current UI/framework may need style attributes; the script policy contains no `unsafe-inline`.
- Cloned forwarded request headers when adding the nonce and CSP before `NextResponse.next`, rather than mutating the inbound Headers object directly.

### Assets

- Reused existing Nexora orbit artwork; no new AI image was generated.
- Added 1200×630 Open Graph/Twitter preview JPG from the existing art and Nexora mark.
- Added 192×192 and 512×512 real-size PWA icons. Corrected the manifest so it no longer advertises a 499×499 source mark as 512×512.
- Added derived favicon and 180×180 Apple touch icon; all are self-hosted.

## Security and privacy decisions

The app's current profile, campaign, community, message and account routes require authentication or expose member-specific data. They are intentionally not indexed. Public campaign visibility inside the app does not automatically make the current campaign route crawlable, because the route itself requires authentication. Do not weaken route auth or RLS to increase SEO coverage.

No database migration was added for V7; this release is a source/config/content/asset change. Existing Supabase migrations remain unchanged.

## Verification results from this environment

- `node --test tests/*.test.mjs`: **55 passed, 0 failed**.
- Focused `node --test tests/seo-indexing.test.mjs`: **8 passed, 0 failed**.
- TypeScript 5.8.3 `transpileModule` parsing pass: **85 `.ts`/`.tsx` files, 0 syntax diagnostics** (syntax-only, not semantic type-checking). This is syntax parsing/transpilation only, not semantic type-checking.
- Both uploaded ZIPs passed `unzip -t`: no compressed-data errors.
- Generated PNG icons were checked for PNG signatures and exact 192×192 / 512×512 dimensions in the new tests.
- `og-nexora.jpg` is a 1200×630 JPEG; the hero WebP remains 1672×941 and approximately 180 KB.
- Source scan found no `transition: all`, five-digit z-index stacking, direct `dangerouslySetInnerHTML`, raw `error.message` JSX pattern, or the listed placeholder strings in shipping app/components/lib code.
- `.github` is not present. Release archives also exclude `.env*` except `.env.example`, `.vercel`, `node_modules`, `.next`, `coverage`, Playwright output and ZIP files.

## Checks blocked by package registry access

- `npm install --ignore-scripts --no-audit --no-fund` timed out.
- `npm install --package-lock-only --ignore-scripts --no-audit --no-fund --offline` failed with `ENOTCACHED` for `@playwright/test`.
- Consequently `next build`, project-version semantic `tsc --noEmit`, ESLint and Playwright browser tests could not run. A standalone global `tsc --noEmit` attempt also fails because project `next`, `react`, Supabase and Node type packages are not installed in this workspace; its missing-module diagnostics are not a semantic validation of source code.
- No new PageSpeed score, browser screenshot, or 320/375/768/1200 px visual pass is claimed.

## Production status and required operator action

This ZIP is a source release only. It has **not** been deployed to Vercel, and this task did not alter or re-query the live deployment. After deployment, confirm HTTP 200 responses for `/robots.txt`, `/sitemap.xml`, `/image-sitemap.xml`, `/rss.xml`, `/topics`, all six topic guides, `/support`, `/privacy` and `/terms`. Then submit `sitemap.xml` in Search Console.

Search indexing and ranking are not guaranteed by metadata or sitemap submission. Keep private/member routes private. See `docs/SEO_INDEXING_GUIDE.md` for the deployment and Search Console checklist.
