# V6.3 privacy, profile and media release notes

## Public legal pages

- `/privacy`: describes account/profile, DOB, campaign, social graph, message, attachment, provider, retention, user-choice and security practices grounded in current code.
- `/terms`: covers age eligibility, acceptable use, user content licence, campaigns, social safety, moderation, intellectual property, service availability and liability limitations.
- Both pages are public, reachable from the shared footer and cross-linked. Support contact: `Waheed786dar@gmail.com`.
- The current product configuration does not publish an operating legal entity or governing law. The legal copy says so rather than fabricating either. The drafts need review by qualified local counsel before they are represented as final legal terms.

## Profile expansion

New nullable fields on `public.nexora_profiles`:

- `website_url` (HTTPS, max 2,048 characters)
- `location_label` (broad, optional, max 80 characters)
- `cover_file_id` (Appwrite ID, max 36 characters)

The profile screen now includes a large image cover, initials avatar, stats, about details, interests, visibility and completion. Editing includes upload preview, file validation and optional website/location.

## Profile media security and lifecycle

- Appwrite bucket: `nexora-media`, private with file security, encrypted storage, antivirus, metadata stripping, 20 MiB bucket cap and JPG/JPEG/PNG/WebP allow-list.
- App-level upload: authenticated only; JPG/PNG/WebP; max 8 MiB; checks signature as well as MIME.
- Appwrite key remains server-only. It is never put in client code or a `NEXT_PUBLIC_` variable.
- Appwrite file IDs start with the first 16 hexadecimal characters of the authenticated user's UUID. The private database RPC validates the same prefix before assigning the profile cover.
- Failed DB attachment triggers a delete attempt for the newly uploaded file. Successful replacement triggers a cleanup attempt for the previous cover.
- Image reads first query the source profile row via Supabase under existing profile RLS; Appwrite is accessed server-side only after that check.

## Production DB migrations

- `20261203022845_profile_expansion_v1`
- `20261203022944_private_definer_rpc_wrappers`
- `20261203023351_profile_cover_owner_binding`

All three are recorded in the live Supabase migration history. Profile columns and function ACLs were read back. The security advisor no longer finds the previous four Nexora public SECURITY DEFINER RPCs. Unrelated legacy `polls` and `room_analytics` warnings and the Auth leaked-password protection warning remain.

## Artwork

The one already-generated image was reused, with no second image-generation attempt per instruction. Master PNG: `public/nexora-hero-orbit.png` (1672×941; approx. 2.09 MB). Production WebP: `public/nexora-hero-orbit.webp` (1672×941; approx. 180 KB). The homepage already referenced this WebP path, so the old asset was replaced at the existing path rather than changing routes or relying on an unreferenced file.
