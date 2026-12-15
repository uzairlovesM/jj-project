# Nexora V7.2 — Eclipse Arena + Creator Question Bank checkpoint

**Date:** 11 December 2026  
**Status:** Local implementation checkpoint; not deployed.  
**Baseline:** V7.1 production source.  
**Product:** Nexora. **Connected Supabase display name:** MSginger (same Nexora database).

## Project identity verified

Nexora's Vercel project `nexora` (`prj_C6gX30uXVHHzt9inhN413ltQhnIW`) has `NEXT_PUBLIC_SUPABASE_URL=https://ogbmuobajeyjluxklifv.supabase.co`. Supabase project metadata for ref `ogbmuobajeyjluxklifv` identifies the display name as `MSginger`. The Vercel environment and Supabase project ref match. This is one application/database with different product and project display names.

The remote Supabase migration ledger currently contains 12 Nexora migrations through `20261203023351_profile_cover_owner_binding`. The new creator question-bank migration is local only and is not applied to the live database.

## UI changes

- Added `styles/tokens.css` as the central semantic palette, spacing, radius, shadow, motion and z-index token owner. Existing V7.1 color literals were moved behind compatibility tokens so `app/globals.css` has no raw hex literals.
- Rebuilt the shared authenticated header with active route states, language control, profile/notifications links and five-destination mobile bottom navigation.
- Reworked the member dashboard into the Play Hub using real Supabase account data. Bounded data is labeled as recent-window counts, not lifetime totals.
- Reworked the public feature grid into an asymmetric editorial composition with campaign, friend-network and result-reveal illustrations.
- Refreshed the shared footer and general panel/form/campaign surfaces.
- Added nine original, local SVG assets: Eclipse Arena, Daily Pulse, Duel, League, Creator Studio, Party Room, Campaign Forge, Friend Network and Result Reveal.
- Added `DESIGN.md` and `docs/NEXORA_PLAY_ENGINE_IMPLEMENTATION_PLAN.md`.

## Creator Studio question library

- Added `public.nexora_question_bank_items` as an owner-scoped content table.
- Added `private.nexora_question_bank_answer_keys`; correct answers are not stored in the public question-bank row.
- Both tables enable RLS. All direct table privileges are revoked from `public`, `anon` and `authenticated`; the browser cannot query either table directly.
- Added `private` SECURITY DEFINER functions with fixed empty `search_path`, explicit `auth.uid()` owner checks, and narrow EXECUTE grants: list (max 50), save/update and delete.
- Added public SECURITY INVOKER wrappers with authenticated-only EXECUTE grants.
- Added `/api/question-bank` GET/POST/DELETE handlers. Each checks the current session, uses RPCs only, and marks owner-private responses `Cache-Control: private, no-store`.
- Added `validateQuestionBankItem` client/server validation for type-specific answer rules, option uniqueness, points, prompt and category bounds.
- Integrated the library into the existing campaign builder: creators can save/update a question, search saved items and add one into the current campaign. Imported option identifiers are regenerated to prevent accidental answer-ID reuse.
- Added a non-PII `question_bank_item_saved` Appwrite event after successful save/update and updated the privacy disclosure.

## Security decisions

- No direct public table grants for question-bank content or answer keys.
- Correct-answer data is returned only by an owner-checked server function to the authenticated owner for editing/reuse.
- Campaign publication still goes through the existing `create_campaign` RPC, which inserts answer keys into the existing private answer-key table. The new bank does not change participant-facing campaign DTOs or grading logic.
- The migration has not been applied to production. No production Auth settings or environment variables have been changed.
- Read-only privilege inspection of the five existing private tables found RLS disabled but no direct `anon` or `authenticated` table grants; `anon` also lacks private-schema USAGE. This does not establish direct table exposure. The Supabase security advisor's current warning is leaked-password protection disabled; it was not changed.

## Verification

- `node --test --test-reporter=spec tests/*.test.mjs`: 75 passed, 0 failed.
- TypeScript syntax transpilation is rerun after the final checkpoint; this is syntax-only, not semantic typechecking.
- SVG XML, CSS brace balance and custom-property references are checked separately.
- Local dependency installation timed out; `node_modules` is absent. Therefore local `next build`, ESLint, semantic `tsc --noEmit`, Playwright and browser screenshots have not been verified.

## Not yet done

- Apply and verify the new migration on a disposable/preview database, then review and explicitly approve production migration.
- Run end-to-end browser tests against the question library and campaign publication flow.
- Implement Daily Pulse, Friend Duels, progression, Leagues and Party Rooms.
- Complete the remaining authenticated screen redesigns and visual test matrix.
- Deploy a Vercel Preview, verify, then separately obtain approval before production deployment.
