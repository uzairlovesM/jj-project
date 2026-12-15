# Security notes

- Never add Supabase `service_role` or Appwrite API keys to client bundles or `NEXT_PUBLIC_*` variables.
- Do not expose the Supabase `private` schema through PostgREST.
- Keep campaign answer keys and attempt scores in the private schema; do not add score columns to public attempt rows.
- RLS must remain enabled on every `nexora_*` public table.
- Chat typing/presence uses private Realtime topics (`chat-<conversation UUID>`). `realtime.messages` policies authorize send/receive only when `auth.uid()` belongs to that conversation. The Supabase Dashboard Channel Restrictions setting must be configured to allow only private channels.
- Appwrite `nexora-media` bucket must remain private, with file-level security enabled, no bucket-level public permissions, encryption and antivirus enabled. The application proxies all file reads after checking Supabase authorization. The `nexora-server-media` key is server-only and scoped to `buckets.read`, `files.read`, and `files.write`; never commit its secret or expose it via `NEXT_PUBLIC_*`.
- Use server-side validation for age, campaign visibility, question lock, time limits, attempt uniqueness and message permissions.
- Teen messaging is restricted to accepted friends by database logic, not just client UI.
- User-provided text must be rendered as text, not injected HTML.
- Before global launch, complete independent penetration testing, abuse/report moderation operations, privacy/legal review, data retention/deletion flows and child-safety review.
