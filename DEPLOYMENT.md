# Nexora deployment notes — V7.1

## Canonical production origin

`https://nexora-xi-pied.vercel.app`

Vercel project: `nexora` (`prj_C6gX30uXVHHzt9inhN413ltQhnIW`). Runtime is set to Node 22.x. `NEXT_PUBLIC_APP_URL` is configured for Production, Preview and Development.

## Required Vercel environment variables

| Key | Target | Type | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Production, Preview, Development | Plain | `https://nexora-xi-pied.vercel.app` |
| `NEXT_PUBLIC_SUPABASE_URL` | Production, Preview, Development | Plain | Existing Supabase URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Production, Preview, Development | Plain | Existing publishable client key |
| `APPWRITE_ENDPOINT` | Production, Preview, Development | Plain | `https://sgp.cloud.appwrite.io/v1` |
| `APPWRITE_PROJECT_ID` | Production, Preview, Development | Plain | `69f4c0c3002facef0299` |
| `APPWRITE_MEDIA_BUCKET_ID` | Production, Preview, Development | Plain | `nexora-media` |
| `APPWRITE_API_KEY` | Production, Preview, Development | Sensitive | Existing scoped server key; server-only, never `NEXT_PUBLIC_` |

The first three variables have been set and verified on the Vercel project. Appwrite values/key are not confirmed on Vercel. Do not paste the secret into source or project docs. Use a Sensitive environment value and rotate the key if it has been exposed previously.


## Appwrite Analytics — V7.1

- Web SDK dependency: `appwrite@30.0.0`.
- Analytics endpoint: `https://sgp.cloud.appwrite.io/v1`.
- Project ID: `69f4c0c3002facef0299`.
- Enabled Web property: `Nexora` / `6b1a09910015016ca6c5`.
- Registered browser platform: `nexora-xi-pied.vercel.app`.
- Tracker bootstrap: root-level `AppwriteAnalytics` component; one module-scoped browser client and `Tracking` instance.
- Automatic events: `pageview`, `outbound_link`, `scroll_depth`, `engagement_time`, and explicitly enabled `file_download`.
- App-specific events: `signup_completed`, `campaign_published`, `campaign_joined`, `campaign_attempt_started`, `campaign_attempt_submitted`, `friend_request_sent`, `message_sent`, `message_attachment_sent`, `profile_updated`, and `profile_cover_uploaded`.
- Default Do Not Track behavior is retained. Analytics is hostname-gated to the exact production host. No Appwrite server API key is shipped to the browser.
- Privacy disclosure added to `/privacy`. Property read-back confirmed `identifyUsers: false`.

No Vercel environment variable is needed for browser Analytics. The server-only Appwrite media variables remain separate. **Deployment and first-event verification are complete:** V7.1 is READY in deployment `dpl_y8dDohYsxX8E5xBB65v8LdXTYzFq`, assigned to the canonical origin. A headed Chrome visit to the homepage was accepted by Appwrite as the first `pageview`. Read-back shows 1 visitor, 1 session, 1 pageview and 1 event, with `eventName=pageview` and `firstSeen=lastSeen=2026-12-10T02:59:54Z`.

See `docs/ANALYTICS_SETUP.md` for implementation, event semantics, property read-back and verification steps.

## Supabase Auth redirect settings

Set Authentication → URL Configuration:

- Site URL: `https://nexora-xi-pied.vercel.app`
- Redirect URL: `https://nexora-xi-pied.vercel.app/auth/callback`
- Optional local development URL: `http://localhost:3000/auth/callback`

In Google Cloud OAuth, use the production origin as an authorized JavaScript origin and the Supabase callback `https://ogbmuobajeyjluxklifv.supabase.co/auth/v1/callback` as the authorized redirect URI. The Google Client ID/Secret remain in Supabase Authentication → Providers → Google. Supabase Site URL and redirect allow-list need dashboard verification.

## Database migrations applied to production

1. `20261130105316_nexora_core_20261130`
2. `20261130110014_nexora_performance_hardening_20261130`
3. `20261130110239_nexora_realtime_authorization_20261130`
4. `20261202110812_allow_message_requests_policy`
5. `20261202115649_profile_settings_atomic`
6. `20261202120358_profile_settings_atomic` (idempotent re-application recorded in production)
7. `20261202120845_block_profile_atomic`
8. `20261202121547_profile_settings_effective_policy`
9. `20261202121901_create_friend_group_atomic`
10. `20261203022845_profile_expansion_v1`
11. `20261203022944_private_definer_rpc_wrappers`
12. `20261203023351_profile_cover_owner_binding`

The new profile fields and functions were read back from the active Supabase project. Public RPCs retain their existing names but are `SECURITY INVOKER` wrappers; privileged function bodies live in `private` with an empty `search_path`. The last security-advisor run contained no Nexora public SECURITY DEFINER RPC warnings.

## Profile cover flow

- `POST /api/profile/cover`: authenticated upload; JPG/PNG/WebP; max 8 MiB; magic-byte verification; private Appwrite storage; cleanup of the new file if DB attach fails; cleanup of the old file after successful replacement.
- Each Appwrite file ID includes a 16-hex prefix derived from the authenticated user's UUID; `private.update_profile_cover` validates the prefix before changing the profile row.
- `GET /api/profile/cover/[fileId]?username=...`: authenticates, selects the matching `nexora_profiles` row under RLS, and only then retrieves the private Appwrite image.
- The bucket is not public. Uploads need the server-only Appwrite environment variables listed above.

## Build and release checks

Run `npm install`, `npm run build`, `npm run typecheck`, `npm run lint`, `npm test`, then `npm run test:e2e`. A deployment must show `READY`, then verify `/`, `/login`, `/dashboard` (authenticated test session), `/profile`, `/profile/edit`, `/privacy`, `/terms`, `/support`, and the OAuth callback.

The V7.1 Node test suite passes 59/59; focused SEO/indexing tests pass 8/8; analytics tests pass 4/4. Global TypeScript 5.9.3 syntax transpilation reported 0 syntax diagnostics across 87 `.ts`/`.tsx` files. The Vercel production build separately passed Next.js compilation and semantic TypeScript, generated 26/26 pages and reached `READY`. Local `npm run typecheck`, `npm run lint` and full Playwright E2E remain unrun in this workspace because local dependency installation timed out (`ENOTCACHED` offline; online npm registry timeout).

## Historical deployment state — 3 December 2026

At the last recorded Vercel inspection on 3 December, the production deployment was V5 `dpl_7R5bNCvRFF9hR1Lam4JEm6M4QM4v` (`READY`). V6.3 had not been deployed then. The Vercel project had no accessible connected Nexora Git repository, and a previous direct source-upload attempt failed Vercel's file-digest validation. This historical record is not a live deployment check for 10 December.

## V7 SEO/discovery deployment checklist — 10 December 2026

V7 updates source metadata and public crawlable content for the canonical host `https://nexora-xi-pied.vercel.app`. It does not require a new Supabase database migration.

V7 SEO routes have been verified in the production HTML. After the completed V7.1 deployment:

1. Verify `https://nexora-xi-pied.vercel.app/robots.txt` lists both `sitemap.xml` and `image-sitemap.xml`.
2. Verify `https://nexora-xi-pied.vercel.app/sitemap.xml`, `/image-sitemap.xml`, `/rss.xml`, `/topics`, each of the six topic guide routes, `/support`, `/privacy` and `/terms` return HTTP 200.
3. Confirm `/dashboard`, `/profile`, `/messages`, `/campaigns`, `/community`, `/settings` and `/api/*` are still protected and return `X-Robots-Tag: noindex, nofollow, noarchive` when fetched.
4. In Google Search Console, use the verified URL-prefix property for the canonical origin and submit `sitemap.xml` from the Sitemaps screen. The existing verification HTML file is `public/googlecf8169c152969783.html`; keep it in the public release unless Search Console instructs otherwise.
5. Inspect `/` and `/topics` with URL Inspection. Request indexing for those public URLs after live testing succeeds. Google can take time to crawl; submission is not a ranking/indexing guarantee.
6. Run PageSpeed Insights on mobile again after deployment. Compare LCP, FCP, TBT, CLS, Accessibility and Best Practices against the supplied 4 December baseline; do not report the old 91–93 score as a V7 score.

V7 currently changes `app/robots.ts`, `app/sitemap.ts`, `app/image-sitemap.xml/route.ts`, `app/rss.xml/route.ts`, `app/topics/*`, `lib/seo-topics.ts`, `lib/site.ts`, `components/json-ld.tsx`, metadata and security headers. Public pages are crawlable; authenticated/member areas are intentionally excluded. See `docs/SEO_INDEXING_GUIDE.md` and `docs/audits/NEXORA_V7_COMPLETE_REVIEW.md`.

**V7.1 deployment status: production READY.** Canonical production alias `https://nexora-xi-pied.vercel.app` is assigned to deployment `dpl_y8dDohYsxX8E5xBB65v8LdXTYzFq`. The live homepage returned HTTP 200. Appwrite accepted the first browser `pageview` and reports 1 visitor, 1 session, 1 pageview and 1 event. The earlier V7-only deployment `dpl_ADxmVZAzXKGfWq1Qnn5v86pnM7Z2` is historical and no longer the current production deployment.
