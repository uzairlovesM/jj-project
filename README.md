# Nexora — V7.2 Eclipse Arena upgrade (in progress)

Nexora is a social quiz/campaign platform built with Next.js App Router, React, Supabase Auth/Postgres/Realtime and Appwrite media storage.

## Canonical website and release state

- Main URL: https://nexora-xi-pied.vercel.app
- Support: Waheed786dar@gmail.com
- Runtime: Node.js 22.x
- Build: `npm run build`
- Unit/contract tests: `npm test`
- **V7.1 is live on Vercel production.** Deployment `dpl_y8dDohYsxX8E5xBB65v8LdXTYzFq` reached `READY` and owns `https://nexora-xi-pied.vercel.app`. Appwrite confirmed the first real `pageview` event: 1 visitor, 1 session, 1 pageview and 1 event.

## Current upgrade checkpoint — Eclipse Arena

- Approved product direction: complete Nexora evolution across Social Gaming, Creator Platform and the ecosystem, balanced priority.
- Confirmed that the Supabase project display name `MSginger` is the existing Nexora database. Its project ref is `ogbmuobajeyjluxklifv`; Vercel's Nexora `NEXT_PUBLIC_SUPABASE_URL` points to the same ref. This is one product/database, not two projects.
- Added a shared semantic token file, premium authenticated navigation, five-destination mobile navigation, a data-backed Play Hub dashboard refresh, a redesigned asymmetric public feature grid, a refreshed shared footer, nine original self-hosted SVG assets and an owner-private Creator Studio question library (local migration staged, not deployed).
- Added `DESIGN.md` and `docs/NEXORA_PLAY_ENGINE_IMPLEMENTATION_PLAN.md`. Product features are phased; visual identity artwork does not imply unbuilt game modes are already live.
- No production database migration, Supabase setting or production deployment has been changed in this checkpoint.

## V7 changes

- Added public `/topics` index and six feature-specific topic pages with unique metadata, canonical URLs, breadcrumbs, related tags and JSON-LD.
- Added `/robots.txt`, `/sitemap.xml`, `/image-sitemap.xml` and `/rss.xml`. Search sitemaps include public routes only; all authenticated/account/API areas remain blocked from indexing.
- Added canonical metadata, Open Graph/Twitter cards, Organization/WebSite/WebApplication structured data, a skip link and Supabase preconnect.
- Improved homepage LCP handling with Next.js 16 Image `preload`, removed the GSAP dependency and removed the JS-only hidden reveal behaviour. The sample-card heading hierarchy is corrected.
- Replaced static script CSP with a per-request nonce, `strict-dynamic` and Trusted Types enforcement; the script policy no longer has `unsafe-inline`.
- Added exact 192×192 and 512×512 app icons and 1200×630 share art using existing Nexora artwork. No new AI image was generated.
- Existing support, privacy, terms, profile expansion, authentication and backend contracts remain part of the source baseline.

## Appwrite Analytics (V7.1)

- Uses `appwrite@30.0.0` with property ID `6b1a09910015016ca6c5` in project `69f4c0c3002facef0299`.
- The browser tracker starts once from the root app layout on `nexora-xi-pied.vercel.app` only.
- Automatic events: pageviews, outbound links, downloads, scroll depth and engagement time.
- Custom events cover onboarding completion, campaign publication and participation, friend requests, messages, attachments and profile updates.
- Do Not Track stays enabled; the property origin allow-list is restricted to the exact production origin; there is no Appwrite API key in the browser bundle. The existing media API key remains server-only.
- See `docs/ANALYTICS_SETUP.md` and `/privacy` for the event catalogue and disclosure.

## Local setup

1. Copy `.env.example` to `.env.local` and provide `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_APP_URL`.
2. For media uploads, set Appwrite server-side values: `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_MEDIA_BUCKET_ID` and `APPWRITE_API_KEY`. The API key must never use a `NEXT_PUBLIC_` prefix.
3. Install dependencies: `npm install`.
4. Run `npm run dev`.
5. Before deployment, run `npm run build`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run test:e2e`.

## Search engine submission

V7 SEO routes are included in the live V7.1 production build. Recheck `/robots.txt`, `/sitemap.xml`, `/image-sitemap.xml`, `/rss.xml` and `/topics`, then submit `https://nexora-xi-pied.vercel.app/sitemap.xml` in Google Search Console. The existing Google verification HTML file is kept under `public/`. Indexing and ranking are not guaranteed; see `docs/SEO_INDEXING_GUIDE.md`.

## Upgrade verification status

- V7.1 baseline Node suite: 59/59 passed before the Eclipse Arena edits.
- Eclipse Arena UI tests are added under `tests/eclipse-arena-ui.test.mjs`; `node --test tests/*.test.mjs` passes 75/75 after the current patch. TypeScript syntax transpilation covers 88 TS/TSX files with 0 syntax diagnostics (not a semantic typecheck).
- Local Next.js build, semantic TypeScript, ESLint, Playwright screenshots and Lighthouse are not yet verified in this environment. Do not report them as passed.

## Verification

- Node test suite: 59/59 passed.
- SEO indexing tests: 8/8 passed.
- TypeScript 5.9.3 syntax-transpilation pass: 87 TS/TSX files, 0 syntax diagnostics (not a semantic typecheck).
- Vercel production build: **passed** on 10 December 2026. Vercel installed 422 packages (429 audited, 0 vulnerabilities), applied the V7.1 source patch, compiled Next.js successfully, passed TypeScript, generated 26/26 static pages and reached `READY`.
- A headed Chrome browser opened the canonical homepage. Appwrite confirmed the first `pageview` (1 visitor, 1 session, 1 pageview, 1 event).
- Local `npm run lint`, full Playwright E2E suite and post-release PageSpeed/CrUX measurements remain unrun. The 59 Node tests and syntax-only TypeScript pass remain source checks.

See `BUILD_STATUS.md`, `TEST_RESULTS.md`, `DEPLOYMENT.md`, `ASSETS.md`, `docs/ANALYTICS_SETUP.md`, `docs/SEO_INDEXING_GUIDE.md` and `docs/audits/NEXORA_V7_COMPLETE_REVIEW.md`.
