# Nexora V7.1 — Appwrite Analytics implementation report

Date: 10 December 2026
Production hostname: `nexora-xi-pied.vercel.app`

## Integration

- Added the pinned Appwrite Web SDK dependency `appwrite@30.0.0`.
- Added `lib/appwrite/analytics.ts`, which lazily creates one browser `Client`, one `Analytics` service and one `Tracking` instance for the page lifetime.
- Added `components/appwrite-analytics.tsx` and mounted it once in the root layout. The module-level guard prevents duplicate starts during React Strict Mode re-mounts.
- Tracking is hostname-gated to the exact Nexora production hostname; local development and unrelated preview domains do not send to this property.
- The SDK's automatic events include `pageview`, `outbound_link`, `scroll_depth` and `engagement_time`; automatic download tracking is explicitly enabled for `file_download`.
- No manual pageview call was added because the Appwrite Web SDK observes History API navigation, including the Next.js App Router. An additional manual call would risk duplicate pageviews.
- Default Do Not Track handling remains enabled. No opt-out flag is passed.
- Analytics uses a public browser project ID and property ID only. No Appwrite server API key is exposed in browser code. The existing Appwrite media integration remains server-side.

## Custom product events

Events use snake_case names and non-identifying properties only:

| Event | Trigger |
| --- | --- |
| `signup_completed` | onboarding profile is saved successfully |
| `campaign_published` | a campaign is published successfully |
| `campaign_joined` | a code-based campaign join succeeds |
| `campaign_attempt_started` | a campaign attempt is created successfully |
| `campaign_attempt_submitted` | an attempt submission succeeds |
| `friend_request_sent` | a friend request action succeeds |
| `message_sent` | a text message insert succeeds |
| `message_attachment_sent` | an attachment and message are linked successfully |
| `profile_updated` | profile save succeeds |
| `profile_cover_uploaded` | profile cover update succeeds |

Nexora does not currently have a purchase/payment flow, so no purchase/conversion event was invented. Event properties deliberately exclude account identifiers, names, emails, phone numbers, message bodies, campaign IDs, question content and file names.

## Appwrite console configuration verified

Project `69f4c0c3002facef0299` was read back through the Appwrite integration. Property `6b1a09910015016ca6c5` is named `Nexora`, enabled, type `web`, and has `identifyUsers: false`. The registered Web platform hostname is `nexora-xi-pied.vercel.app`. The property's origin allow-list was narrowed from wildcard to the single origin `https://nexora-xi-pied.vercel.app` and read back successfully.

## Privacy policy

`/privacy` now describes the analytics provider, automatic/custom events, data categories, default DNT behavior, the absence of analytics cookies/browser storage, and the fact that Appwrite transiently processes IP addresses for coarse geolocation/rate limiting/anonymous visitor hashing but does not store IP addresses with analytics events. Signed-in user identification remains disabled for this property.

## Validation

- `node --test tests/*.test.mjs`: 59 passed, 0 failed.
- `node --test tests/appwrite-analytics.test.mjs`: 4 passed, 0 failed.
- TypeScript transpile syntax pass: 87 TS/TSX files, 0 syntax diagnostics. This is not semantic type checking.
- The npm registry timed out during dependency installation. Therefore a full Next.js build, semantic `tsc --noEmit`, ESLint and Playwright E2E did not run in this environment.

## Deployment and first-event status

V7.1 is live on Vercel production deployment `dpl_y8dDohYsxX8E5xBB65v8LdXTYzFq` (deployment URL `nexora-f5mnb61qg-uzairlovesms-projects.vercel.app`), state `READY`, canonical alias `https://nexora-xi-pied.vercel.app`. Alias assignment reported no error. The production Next.js build compiled successfully, passed TypeScript and generated 26/26 static pages.

The canonical homepage was opened in a headed Chrome browser. Appwrite's `analytics_list_metrics` read-back confirmed the first automatic event as `pageview` at `2026-12-10T02:59:54Z`. The event-name dimension returns `pageview`; aggregate metrics show **1 visitor, 1 session, 1 pageview and 1 event**. The property's `accessedAt` and `firstAccessedAt` fields are populated with the corresponding timestamp.

This confirms the first automatic browser event reached Appwrite. It does not mean every custom event has been tested end-to-end; those hooks are covered by source-level regression tests and should be verified when the corresponding real product actions are exercised. Appwrite intentionally filters automated browser testing traffic.
