# Nexora Appwrite Analytics

## Configuration verified in Appwrite

- Endpoint: `https://sgp.cloud.appwrite.io/v1`
- Project: `69f4c0c3002facef0299`
- Analytics property: `Nexora` (`6b1a09910015016ca6c5`)
- Registered Web platform hostname: `nexora-xi-pied.vercel.app`
- Property: enabled; Web type; `identifyUsers` is disabled.

The project already had an Appwrite server-side media integration implemented through authenticated REST calls. It did not have a browser SDK `Client` instance to reuse. Analytics therefore uses one lazy, module-scoped Web SDK client, separate from the server-only media API-key integration. No Appwrite API key is included in browser code.

## Installation and startup

`appwrite` is pinned to `30.0.0` in `package.json`. `AppwriteAnalytics` is mounted once from the root `app/layout.tsx` and calls `startAppwriteAnalytics()` in a browser `useEffect`. The analytics helper:

1. Runs only on the exact production hostname `nexora-xi-pied.vercel.app` (hostname matching is case-insensitive).
2. Creates one Web SDK `Client`, one `Analytics` service and one `Tracking` instance per browser page lifetime.
3. Calls `tracking.start()` once. The SDK automatically tracks `pageview`, `outbound_link`, `scroll_depth` and `engagement_time`, including history-based Next.js App Router route changes.
4. Calls `tracking.enableAutoDownloadTracking()` once to enable `file_download` events.
5. Leaves Appwrite's default Do Not Track behavior enabled. It does not set `respectDoNotTrack: false`.

Manual `pageview()` calls are intentionally not added: Appwrite's Web SDK already observes History API navigation and Next.js route changes. Manually firing another pageview would risk double-counting route views.

## Nexora product events

Custom events use lower-case snake_case names and are fired only after the associated operation succeeds.

| Event | Successful action | Properties |
|---|---|---|
| `signup_completed` | Profile onboarding save | `locale` |
| `campaign_published` | Campaign publication | `category`, `visibility`, `question_count` |
| `campaign_joined` | Join-by-code flow | `join_method` |
| `campaign_attempt_started` | Attempt creation | `join_method` |
| `campaign_attempt_submitted` | Attempt submission | `auto_submitted` |
| `friend_request_sent` | Friend request created | none |
| `message_sent` | Text message inserted | `message_type` |
| `message_attachment_sent` | Attachment and message records created | `attachment_type` |
| `profile_updated` | Profile update saved | `locale` |
| `profile_cover_uploaded` | Profile cover upload attached | none |
| `question_bank_item_saved` | Creator saves or updates a reusable question | `question_type`, normalized `category` |

There is no purchase event because Nexora does not currently have a purchase or payment flow. Do not invent a revenue event until a real payment action exists.

Analytics properties intentionally avoid direct identifiers and user-generated content. Do not add account IDs, display names, email addresses, phone numbers, message bodies, campaign IDs, question text or uploaded file names to event properties. Keep event properties aggregate and non-sensitive.

## Privacy behavior

- Appwrite Analytics does not set cookies or write visitor IDs to local/session storage.
- Appwrite uses an IP address transiently for approximate geolocation, rate limiting and anonymous visitor-hash calculation, but does not store the IP address with the event. Avoid describing this as “no IP processing”.
- Browser Do Not Track is respected by default. Do not opt out by setting `respectDoNotTrack: false`.
- The Nexora Analytics property has `identifyUsers: false`; browser analytics are not intentionally linked to Nexora account IDs.
- The privacy policy at `/privacy` describes the analytics events and data processing.

## Appwrite-origin setup read-back

The Appwrite project was read back on 10 December 2026. It contains the enabled Web analytics property with the exact property ID above and a Web platform registered for `nexora-xi-pied.vercel.app`. The property `allowedOrigins` was tightened from `[*]` to the single production origin `https://nexora-xi-pied.vercel.app` and read back successfully.

## Deployment and first event

V7.1 is deployed and `READY` in Vercel production deployment `dpl_y8dDohYsxX8E5xBB65v8LdXTYzFq`, assigned to `https://nexora-xi-pied.vercel.app`. The canonical homepage was opened in a headed Chrome browser. Appwrite read-back confirmed the first automatic `pageview` event at `2026-12-10T02:59:54Z`. Aggregate metrics for the property show 1 visitor, 1 session, 1 pageview and 1 event; the event-name dimension returns `pageview`. This verifies the first automatic event; it does not yet verify every custom product event or a full browser E2E suite.

Appwrite intentionally ignores automated Playwright/Puppeteer/Selenium test traffic. The SDK's default Do Not Track behavior remains enabled. Browser extensions, network filters or CSP can prevent delivery for other visitors.

No Appwrite server API key or Vercel environment variable is required for this browser tracking integration. The existing server-only media API key remains separate and must never be exposed to the browser.
