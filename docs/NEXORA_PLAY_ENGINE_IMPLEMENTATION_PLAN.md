# Nexora Play Engine — implementation plan

**Approved direction:** Complete Nexora evolution (Social Gaming + Creator Platform + ecosystem)
**Priority:** Balanced
**Design:** Eclipse Arena
**Database:** Existing Supabase project `MSginger` (`ogbmuobajeyjluxklifv`), confirmed from Nexora Vercel's `NEXT_PUBLIC_SUPABASE_URL` and Supabase project metadata.
**Production:** Existing Vercel project `nexora`, canonical `https://nexora-xi-pied.vercel.app`.

## Non-negotiable invariants

1. Preserve campaign scoring, attempt limits, result-release policy and private answer-key boundaries.
2. No client-authored scores, XP totals, streak balances, league points or room phase transitions.
3. Every new exposed table: RLS enabled, table grants revoked then least-privilege grants, allow/deny SQL tests.
4. New transactional functions: authenticated ownership checks, fixed safe `search_path`, qualified object names, narrow EXECUTE grants, idempotency and concurrency tests.
5. Friend/block rules must be enforced in database and server flows, not merely hidden in UI.
6. Content used by ranked/competitive modes must be immutable/versioned for the lifetime of the activity.
7. Notifications are deduplicated, preference-aware, rate-limited and support quiet hours.
8. Existing chat keeps priority over new realtime experiences. Broadcast for discrete events; Presence only for slow-changing membership state.
9. Appwrite private media and authenticated Next.js proxy remain the only media delivery path.
10. Production database migrations and production deployment are separate, explicitly verified steps.

## Phase order

### 0 — Design and integrity foundation
- Lock shared tokens and app shell.
- Inventory current public/private tables, grants, RLS, functions, triggers, indexes, auth settings and Realtime use on the existing MSginger project.
- Create threat model and migration contract tests.
- Decide content version model and transactional idempotency conventions.
- Add baseline product-event names only where user actions already succeed; no sensitive event properties.

### 1 — Daily Pulse + Creator Studio essentials
- Owner-private reusable question bank with correct answers in the private schema, authenticated owner RPCs and builder reuse (local implementation checkpoint completed; migration staged, not deployed).
- Daily challenge registry with a stable content version and timezone boundary.
- Daily completion state and streak derivation based on server timestamps.
- Weekly goal configuration and opt-in reminder preferences.
- Creator question bank with owner scoping, reuse without leaking private content, draft autosave and immutable publish versions.
- Publish validation and item-level aggregate analytics.

### 2 — Friend Duels + progression
- Friend-only invitations, accept/decline, expiry, rematch and forfeit state machine.
- Identical immutable campaign version and server-authoritative scoring.
- Append-only reward ledger, unique grant keys and capped achievement rules.
- XP is cosmetic lifetime progress; weekly competitive points remain separate.

### 3 — Leagues
- Opt-in weekly cohorts; no global empty league.
- Qualifying points from verified completed activities only.
- Atomic weekly settlement, tie rules, reconciliation and audit history.
- Cooperative friend-group goals before team-versus-team competition.

### 4 — Party Rooms
- Invite-only small rooms, private Broadcast channels, Presence for membership only.
- Server-authoritative room state, per-round event IDs, reconnect snapshots and host transfer policy.
- Admission controls based on measured Realtime capacity; graceful shutdown and cleanup.

## Acceptance gates

- Existing 59+ Node contract tests stay green.
- New SQL tests cover anon/authenticated access, ownership, blocks, private content, duplicate requests, concurrent completion and settlement.
- Route/API tests cover authentication, rate limiting, validation, idempotency and safe error messages.
- E2E checks cover 375/768/1440, keyboard, reduced motion, no horizontal overflow, empty/loading/error/success states and console/network failures.
- Before live rooms: measured simultaneous chat + room load, message fan-out, channel authorization and reconnect tests.
- Before release: Vercel Preview build and browser verification; explicit owner approval before applying migrations to production or aliasing deployment.

## Current implementation checkpoint

- Confirmed Vercel project `nexora` points to `https://ogbmuobajeyjluxklifv.supabase.co`.
- Supabase project lookup confirms display name `MSginger`, ref `ogbmuobajeyjluxklifv`, status `ACTIVE_HEALTHY`. This is the Nexora database.
- Existing repository migration ledger and connected project migration ledger both show the same 12 migrations through `20261203023351_profile_cover_owner_binding`.
- Read-only privilege audit of five `private` tables: RLS is off, but `anon` has no schema USAGE and neither `anon` nor `authenticated` has SELECT/INSERT/UPDATE grants on those tables. They are not directly table-readable by those roles in the inspected privilege state. Keep private schema unexposed and direct grants revoked; add RLS defense-in-depth only after reviewing function-owner and migration behavior.
- Supabase security advisor currently reports leaked-password protection disabled. This is an Auth setting to review separately; no change was made.
- Initial V7.1 Node suite: 59 passed, 0 failed.
