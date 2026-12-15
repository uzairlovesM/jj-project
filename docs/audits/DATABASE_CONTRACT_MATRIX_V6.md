# Nexora database CHECK contract matrix — V6

Live Supabase inspection counted **43 CHECK constraints** for the Nexora public/private schemas. This matrix groups the 43 checks by data contract and records the input path. Exact database defaults/RPC-owned values must not be replaced by client-provided values.

| Contract / CHECK purpose | Accepted domain or range | Source of truth / enforcement path | Client guard |
|---|---|---|---|
| Private answer key `correct_options` | JSON array | `create_campaign` RPC from question builder `correct` arrays | `validateCampaignPayload` requires `correct` array and selected answers. |
| Private profile `age_band` | `teen` / `adult` | `complete_profile` and `update_private_profile` calculate this from DOB | DOB 13–120; client and server validation. Never client-selected. |
| Private DOB visibility | DB supports `private`, `friends`, `public` | `update_private_profile` | UI/RPC exposes `private` or `friends`; V6 rejects `public` in the user-facing settings RPC. |
| Block self-reference | blocker and blocked profile must differ | `block_profile` RPC | Friends API rejects self; RPC repeats the guard. |
| Campaign answer `selected_options` | JSON array | campaign answer API/RPC | API rejects non-array entries and non-string options. |
| Attempt status | database-defined workflow values | attempt start/submit/expire RPCs | not user-supplied; the UI reads server state only. |
| Campaign question `options` | JSON array | campaign creation RPC | builder creates arrays; validator checks structure and IDs. |
| Question points | integer 1–100 | campaign creation API + RPC | `validateCampaignPayload`. |
| Question position | positive integer | builder order + campaign creation API | `validateCampaignPayload` assigns 1-based positions. |
| Question prompt | 1–500 characters | campaign creation API + RPC | `validateCampaignPayload`. |
| Question type | `single_choice`, `multiple_select`, `true_false`, `short_text` | campaign builder and creation API | `DATABASE_ENUMS.question_type` + validator. |
| Campaign end/start | end must be after start when both supplied | campaign creation API + RPC | date parsing and ordering validation. |
| Scheduled results timestamp | required and valid when release is `scheduled` | campaign creation API + RPC | `validateCampaignPayload`. |
| Campaign description | ≤1,000 characters | campaign creation API | `validateCampaignPayload`. |
| Leaderboard visibility | `creator`, `participants`, `public`, `hidden` | campaign builder/creation API | `DATABASE_ENUMS` + validator. |
| Result mode | `score_only`, `full_review`, `leaderboard` | campaign builder/creation API | `DATABASE_ENUMS` + validator. |
| Results release | `instant`, `after_all`, `manual`, `scheduled` | campaign builder/creation API | `DATABASE_ENUMS` + validator. |
| Campaign status | database-defined publication workflow values | creator publish/archive RPCs | not accepted from campaign-create payload. |
| Time limit | null or 60–14,400 seconds | campaign builder/creation API | 1–240 minute UI value converted to seconds and validated. |
| Campaign title | 1–100 characters | campaign creation API | `validateCampaignPayload`. |
| Campaign visibility | `public`, `friends`, `code_only` | campaign builder/creation API + access RPC | `validateCampaignPayload`; code never bypasses friends-only checks. |
| Conversation member role | database-defined membership roles | conversation/group creation RPCs | not user supplied. |
| Conversation type | database-defined conversation types | open-direct/create-group RPCs | determined by the selected endpoint/RPC. |
| Follower self-reference | a profile cannot follow itself | friends API | target UUID validated and self-follow rejected. |
| Friend group name | 1–60 characters | `create_friend_group` transactional RPC + friend-group API | Trimmed character-count guard before insert. |
| Friendship self-reference | requester and addressee differ | send-friend-request RPC + friends API | self-request rejected before RPC. |
| Friendship status | database-defined relationship workflow values | request/accept/decline/remove logic | status strings are server-owned. |
| Attachment byte size | positive integer | Appwrite upload API + attachment insert | rejects 0-byte/over-20-MiB file. |
| Attachment provider | `appwrite` / `supabase` | media attachment insert path | server writes provider; no client-controlled provider. |
| Reaction length | 1–32 characters | chat reaction UI and Supabase insert | client guard before insert. |
| Message-request self-reference | requester and recipient differ | `open_direct_conversation` RPC + conversation API | self-recipient rejected before RPC. |
| Initial message | null, or 1–2,000 characters | conversation API/RPC | direct-conversation route validates length and rejects blank strings. |
| Message-request status | database-defined request workflow values | request/accept/decline workflows | statuses server-owned. |
| Message body length | ≤10,000 characters | composer + message table | `maxLength`, send guard; attachment messages use allowed message types. |
| Message body presence | text message cannot be empty | message composer/database check | composer rejects blank text. |
| Message type | `text`, `image`, `video`, `voice`, `file`, `system` | composer/attachment pipeline | only UI-selected known types are written. |
| Friend request policy | `everyone`, `friends_of_friends`, `nobody` | settings validation + atomic settings RPC | `validateProfileSettings`. |
| Locale | `en`, `ur`, `roman` | onboarding/profile/settings | `validateProfileBasics` and `validateProfileSettings`. |
| Profile visibility | `public`, `friends`, `private` | settings validation + atomic settings RPC | `validateProfileSettings`. |
| Stranger message policy | `everyone`, `friends`, `requests`, `nobody` | settings validation + atomic settings RPC; teen trigger forces `friends` | exact-value client and server validation; live migration includes `requests`. |
| Report target cardinality | exactly one of profile/campaign/message | reports API | report type maps to exactly one target column. |
| Report reason | 5–1,000 characters | report dialog + reports API | `minLength`, `maxLength`, server guard. |
| Report status | database-defined moderation workflow values | report creation/review workflow | default/RPC-owned, not arbitrary UI input. |

## API/RPC hardening added

- `POST /api/profile` and `PUT /api/profile` validate profile data before RPC calls.
- `PUT /api/profile/settings` validates exact enum arrays and boolean values, then calls `public.update_profile_settings_v2` (a thin wrapper over the atomic `public.update_profile_settings` RPC) and returns the database-effective messaging policy after age-based enforcement.
- `POST /api/campaigns` validates all campaign and question fields before `create_campaign`.
- `POST /api/campaigns/[id]/answers` rejects malformed question IDs/options payload shape before answer RPC.
- `POST /api/conversations` validates user IDs, no self-conversations, group name, membership count/UUIDs, and initial message.
- `POST /api/reports` enforces exact target cardinality through an explicit discriminated type and validates reason length.
- `POST /api/friends` rejects self-actions and delegates block cleanup to `public.block_profile`.
- `POST /api/friend-groups` delegates to `public.create_friend_group`, which validates accepted friendships, excludes the owner from the selection, and inserts the group plus memberships atomically.
- API error bodies are mapped to friendly text and do not forward raw Postgres messages.
