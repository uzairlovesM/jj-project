# Nexora production repair log — 2 December 2026

## Database fixes applied

- `allow_message_requests_policy`: allowed `requests` in `nexora_profiles.stranger_message_policy`.
- `profile_settings_atomic`: validates all settings in one security-definer transaction and updates private birthday visibility before applying public profile settings, preserving the under-18 trigger.
- `block_profile_atomic`: inserts the block and removes reciprocal friendship/follower links in one transaction.
- `profile_settings_effective_policy`: returns the actual `stranger_message_policy` after the teen-enforcement trigger so the settings UI does not show a policy the database rejected.
- `create_friend_group_atomic`: creates a friend group and all memberships atomically and validates that every selected member is an accepted friend.

## Vercel configuration

The canonical `NEXT_PUBLIC_APP_URL` is `https://nexora-xi-pied.vercel.app` across all standard environments. A new build is required before this variable is active in the running bundle.

## Key constraints

- Under-18 accounts remain friends-only for stranger messaging.
- Join codes do not bypass friends-only campaign visibility.
- Private campaign answer keys and scores remain in the private schema.
- No environment secret is included in the project archive.
