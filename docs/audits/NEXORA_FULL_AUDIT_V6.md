# Nexora full UI, UX and code audit — V6

Date: 2 December 2026  
Production origin: `https://nexora-xi-pied.vercel.app`

## Scope and evidence

The review covered the Next.js App Router pages, shared layout and navigation, profile/onboarding/settings flows, campaign creation/attempt handling, messages, friends, notifications, Appwrite upload routes, Supabase migrations/RPCs, CSS, React effects/timer cleanup, copy control, and the live Supabase constraint catalogue. The live Nexora schema has 43 `CHECK` constraints across the public and private schemas. Existing RLS remains enabled for Nexora public tables; private result/answer data remains inaccessible to `anon` and `authenticated` through direct table reads.

The audit is a source/contract review plus unit tests and live-database verification. A full interactive browser matrix at 320/375/768/1200 CSS pixels and 200% zoom has not been run in this environment; the local npm registry connection timed out. The Vercel build is the required final compile/runtime gate. The local dependency install is still blocked by registry DNS, so no full Next.js typecheck/build or browser E2E result is claimed. Do not interpret source-level breakpoints as proof of device screenshots.

## Confirmed issues found and changes applied

| Area | Defect | V6 change |
|---|---|---|
| Profile constraint | `complete_profile` selects `requests` for adults but the initial CHECK allowed only `everyone`, `friends`, `nobody`. | Existing production migration `allow_message_requests_policy` expands the constraint; V6 profile settings now validate all selectable values before Supabase calls. |
| Profile settings | Public and private privacy settings were saved in separate requests, allowing partial success. | Added `public.update_profile_settings` security-definer RPC with explicit enum/boolean guards, safe empty search path and authenticated-only execute grant. It updates age/birthday privacy and public settings in one transaction. |
| Profile API | Username, name, bio, interests, locale, birthday visibility and DOB could reach RPC without the full UI contract. | Shared `validateProfileBasics`; server validation enforces DOB 13–120, exact locale, 1–20 interests of at most 40 characters, username/display-name limits and private/friends birthday selection. |
| User-facing errors | Several API routes returned Postgres/Supabase `.message` values. | Added `toPublicErrorMessage`; API failures now return plain-language safe messages and server pages use a generic error boundary. |
| Login destination | OAuth callback defaulted to `/onboarding`; authenticated visits could still render public entry pages. | Callback default is `/dashboard`, rejects protocol-relative `next` URLs, and `/` + `/login` redirect authenticated users. Dashboard sends incomplete profiles to onboarding. |
| Logout | A server action existed but no global navigation affordance was present. | Shared header now exposes a server-action Log out control in the responsive menu; dashboard retains its sign-out action. |
| Messages mobile overflow | Conversation layout used a rigid first column and empty-state text could force a wider intrinsic size. | Grid now uses `minmax(0, …)`, children use `min-width:0`, and empty-state text wraps safely with `overflow-wrap:anywhere`. |
| Typography | Several display elements used a separate Noto serif family and tight line-height. | Shared `--font-display` and `--font-body` tokens use self-hosted Lato WOFF2 files through `next/font/local`; Noto Naskh Arabic is self-hosted for the Urdu/Arabic script fallback. The build no longer fetches Google Fonts. Next.js self-hosts the fonts in the deployment; font binaries are not in the source archive. Mobile title sizes/line-height are normalized. |
| Support | No dedicated support route. | Added `/support`, help topics, safety guidance, `mailto:` actions and the provided support address. Linked from shared navigation/footer. |
| Server read failures | Some pages treated failed queries as empty collections/default settings. | Critical dashboard, profile, settings, community, messages, friends and campaign queries now fail into the shared recovery screen instead of fabricating an empty state. |
| Group/relationship integrity | A block action performed multiple writes independently. | Added `public.block_profile` transaction: create block and remove reciprocal friendship/follower relationships atomically. Friend-group creation is also now one transaction with server-side accepted-friend validation. |
| Forms and accessibility | Some form failures were silent or could be submitted repeatedly; report flow used browser prompts. | Added reusable `ErrorNotice`, retry actions with preserved state, busy/disabled controls, associated field errors and a native `<dialog>` report form with keyboard/Escape behavior. |
| Upload limits | Client upload could send an empty or oversized file before the storage rejection. | Attachment and campaign-cover routes reject zero-byte and over-20-MB files before Appwrite calls; campaign cover requires an image MIME type. |
| Asset quality | Brand/hero visuals were mostly CSS-only. | Added a bespoke PNG brand mark and original high-resolution Nexora hero artwork; the page serves an optimized WebP rendering while retaining the PNG asset. |

## Database contract inventory

See [`DATABASE_CONTRACT_MATRIX_V6.md`](./DATABASE_CONTRACT_MATRIX_V6.md) for the full field-to-UI/API/RPC map. Important rules:

- `stranger_message_policy`: `everyone`, `friends`, `requests`, `nobody`. The age enforcement trigger continues to force `friends` for under-18 profiles.
- Profile visibility: `public`, `friends`, `private`; friend-request policy: `everyone`, `friends_of_friends`, `nobody`; locale: `en`, `ur`, `roman`.
- The database permits `public` for the private DOB visibility CHECK, but the private-profile RPC contract currently allows the user-facing `private`/`friends` choices only. V6 does not send the database-only `public` value through the settings RPC.
- Campaign creation validates visibility, results release, result mode, leaderboard visibility, title/description lengths, time limit, start/end ordering, scheduled release timestamp and all question fields/option arrays before both client submission and server RPC.
- Report creation enforces exactly one target and a 5–1,000 character reason. Message-request creation validates a non-empty 1–2,000 character initial message. Conversation group creation validates title and unique member IDs.
- Message text has a 10,000 character UI/API-boundary guard; attachments require a non-empty file up to 20 MiB; reactions are bounded to 1–32 characters.
- Workflow-owned values such as attempt status, report status, conversation type/member role and campaign publication status are generated by the trusted RPC/database layer, not accepted as arbitrary user input.

## Shared design and accessibility

- All routes remain under the shared root layout/header/footer.
- Display and body type use shared tokens. Arabic/Urdu uses the bundled Noto Naskh script font.
- Interactive controls have visible focus rings; focus uses the gold accent against the dark surface.
- Control borders are brighter than decorative panel borders so fields/buttons are not identified by colorless outlines alone.
- Profile and settings validation messages are associated with their controls via `aria-describedby`.
- The report modal uses native `<dialog>` semantics rather than a custom tab trap.
- Loading and error boundaries have explicit text states; reduced-motion users do not receive a shimmering animation.
- Input labels are visible beside profile, settings, campaign, friend-search, chat-search and message-composer fields. Hidden file inputs are activated by labelled buttons.

## Responsive layout targets implemented in CSS

- 320–380 px: compact header, no horizontal overflow, single-column dashboard/messages, smaller titles/options.
- 381–620 px: one-column hero/support/content layouts, full-width actions, message grid collapses.
- 621–900 px: messages/support grid collapses before intrinsic text can push the viewport wider.
- Above 900 px: two-column desktop composition with flexible minimum widths.

## Decorative elements to review (preserved by design)

Homepage floating campaign chips/hero previews are explicitly labelled as sample/preview artwork, not verified live user metrics or genuine member testimonials. No new testimonial/trust-badge content was added. The hero preview uses original PNG/WebP artwork, while the PNG brand mark is used in the shared header/footer. Any static numerical marketing claim should be approved or wired to real telemetry before external promotion.

These are not automatically removed because the gold/purple glassmorphism theme is intentional: the hero orbit/ring treatment, translucent panels, radial purple/gold highlights, floating campaign chips, subtle card glows, and the new support-page orbit accent. The new hero image is original generated artwork, not a documentary photograph or an external testimonial.

## Verification still required

1. Run the production build on Vercel and inspect the new deployment logs.
2. Complete the interactive viewport/zoom/keyboard matrix on a browser (including 320 px and 375 px).
3. Complete one adult and one teen sign-up/settings pass; confirm under-18 settings are forced to friends-only after the atomic RPC.
4. Complete a full media upload only after the server-only Appwrite API key is configured in Vercel.
5. Confirm Supabase Auth Site URL and exact callback allow-list use `https://nexora-xi-pied.vercel.app` and `/auth/callback`; this is separate from `NEXT_PUBLIC_APP_URL`.

## Security and billing

No new paid API or audit service is introduced. The changes use existing Supabase/Vercel/Appwrite services. No `.env`, `.env.local`, API secret or service-role key is included in the release archive. `APPWRITE_API_KEY` must remain a sensitive server-only Vercel environment variable, never a `NEXT_PUBLIC_` variable.

## Additional defects found during the second pass

- Settings API response handling previously omitted the RPC `data` field before checking the returned effective policy. Fixed and covered by a response-contract regression test.
- Campaign-cover upload route contained statements outside the request handler. Replaced with an authenticated, MIME/size-checked handler and safe errors.
- Chat composer contained duplicate imports/attributes and could leave its sending state busy after a rejected payload. Fixed with validation before pending state and preserved draft content on failure.
- Friend-list requests now abort during unmount; clipboard feedback timers are cleared and restarted safely.
- The prior Google-hosted font dependency was replaced with local Lato and Noto Naskh Arabic WOFF2 assets.
- Muted text token was adjusted after contrast calculation on the raised card surface; current `--ink-500` reaches 6.48:1 on `#25153a` and 7.43:1 on `#13091f`.
- Homepage showcase metrics were removed/relabelled as a preview to avoid fabricated live platform statistics.

## Verification limitations

- `node --test tests/*.test.mjs`: 33/33 passing.
- TypeScript TS/TSX transpilation syntax check: 69 files, zero syntax diagnostics. This is not a semantic TypeScript check.
- JavaScript syntax checks and source scans for raw backend error leaks and common placeholders: passed.
- A full Next.js production build, ESLint run, browser E2E, 320/375/768/1200px visual checks, 200% zoom and keyboard-only browser run remain unverified because local dependency installation is blocked by npm registry DNS.
- Supabase schema/RPC changes were applied and read back through the live connector. Vercel V6 deployment remains separate from the already-READY V5 deployment until the V6 source build is confirmed READY.
