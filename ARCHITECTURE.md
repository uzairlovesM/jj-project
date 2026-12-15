# Nexora architecture

## Trust boundaries

- Browser: public UI, client-side form state, Supabase publishable key only.
- Next.js server: Supabase cookie session verification, privileged RPC invocation through the authenticated user context, Appwrite API key usage, and private media proxying.
- Supabase public schema: user-visible application metadata protected by RLS.
- Supabase `private` schema: birth dates, campaign join-code hashes, answer keys, and attempt score records. It is not added to PostgREST exposed schemas and has no client table grants.
- Appwrite Storage: one private bucket. Files are only delivered through authenticated Next.js routes.

## Core flows

### Authentication and onboarding

Google OAuth → `/auth/callback` → profile trigger → `/onboarding` → `complete_profile` RPC. DOB is stored in `private.profile_private_details`; age is calculated server-side. Under-18 profiles are forced to friends-only stranger messaging by a database trigger.

### Campaigns

Creator → `create_campaign` RPC → `nexora_campaigns` + `nexora_campaign_questions` + private answer keys/secrets. A participant joins via public visibility, accepted friendship, or a hashed join code. `start_campaign_attempt` enforces one attempt per account. `save_campaign_answer` writes participant answers without returning correctness. `submit_campaign_attempt` grades server-side and writes score to `private.campaign_attempt_results`. `get_campaign_result`, `get_campaign_review`, and `get_campaign_leaderboard` reveal only the result settings the creator released.

### Social graph

`nexora_friendships` models accepted mutual friendships. `nexora_followers` models one-way follows. `nexora_blocks` is checked by friend, messaging, follow, and conversation access paths. Friend groups are private owner-managed lists.

### Messaging

Supabase Realtime handles messages, answers, typing broadcasts and presence. Message rows and membership are RLS-protected. Attachment metadata stays in Supabase; bytes are stored in Appwrite. The media proxy checks that the signed-in user can access the message attachment before streaming the file.

## Performance and reliability

- Server Components for read-heavy pages; Client Components only for interactive flows.
- Realtime subscriptions are scoped to one campaign or conversation and cleaned up on unmount.
- Message history is bounded to a recent window; pagination and upload retry polish remain follow-up work.
- Stable seeded shuffling prevents question order from changing on refresh.
- No correctness feedback is emitted from save-answer RPCs.
- Vercel deployment and load/performance testing are still pending.
