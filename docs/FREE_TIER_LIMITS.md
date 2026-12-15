# Free-tier operating limits (checked 30 November 2026)

These are provider quotas, not a promise that Nexora can support a large production audience for free.

## Supabase Free

- 50,000 monthly active users
- 500 MB database per project
- 5 GB egress
- 1 GB file storage
- Free projects pause after one week of inactivity
- Realtime quotas and peak-connection limits also apply

Source: https://supabase.com/pricing and https://supabase.com/docs/guides/platform/billing-on-supabase

## Appwrite Free

- 75,000 monthly active users
- 2 GB storage
- 5 GB bandwidth
- 750,000 executions
- One database, one bucket and two functions per project
- Free projects pause after one week of inactivity

Nexora therefore uses one shared private media bucket rather than multiple buckets.

Source: https://appwrite.io/pricing

## Vercel Hobby

- Free plan for personal, non-commercial use only
- Commercial use requires a suitable paid plan

Source: https://vercel.com/legal/terms and https://vercel.com/pricing

## Operational conclusion

These free plans are suitable for development, demos and a limited non-commercial pilot. They are not an always-on production guarantee: Supabase and Appwrite free projects can pause after a week without activity, and Vercel Hobby cannot host a commercial service. Before a worldwide public launch, decide the legal/commercial model and budget for uptime, backups, bandwidth, Realtime, moderation and support.
