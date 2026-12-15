# Nexora — Eclipse Arena Design System

## Direction

**Fusion line:** Nexora's existing orbital identity + premium esports broadcast composition + editorial typography hierarchy + restrained luxury material design. The result is a social-gaming arena, not a generic neon dashboard.

**Scene:** A member opens Nexora on a mid-range Android phone, immediately sees the next useful action, can move into a quiz or creator flow with one tap, and can still navigate friends and private messages without fighting the interface.

## Tokens

| Role | Token | Value / source |
|---|---|---|
| Background | `--color-bg` | `--nexora-night` / `#100819` |
| Deep surface | `--color-surface-raised` | `--nexora-panel-strong` / `#211331` |
| Elevated surface | `--color-surface` | `--nexora-panel` / translucent plum |
| Primary text | `--color-text` | `--nexora-ice` / `#F8F5FF` |
| Muted text | `--color-muted` | `--nexora-muted` / `#B9AED3` |
| Brand action | `--color-accent` | `--nexora-gold` / `#FFD700` |
| Competitive signal | `--nexora-violet` | `#6E4BB5` |
| Live signal | `--nexora-live` | `#65DDF0` |
| Success / danger | `--nexora-success` / `--nexora-danger` | `#6DD7AD` / `#FF777E` |
| Spacing | `--space-*` | 4px-based rem scale |
| Radius | `--radius-*` | 0.625rem / 0.9375rem / 1.5rem / 2rem / full |
| Motion | `--ease-*`, `--dur-*` | smooth / expo-out; 150 / 250 / 600ms |
| Layering | `--z-*` | header 30, dropdown 40, modal 51, mobile nav 30 |

All new visual work must use semantic tokens. Existing legacy styles are being migrated incrementally; do not add new raw palette values in components.

## Typography

- UI and display: self-hosted Lato via `next/font/local`; the V7.1 source already loads only regular and bold weights.
- Urdu: self-hosted Noto Naskh Arabic for RTL content.
- No new font download, external font request or extra font family is required for this phase.
- Display hierarchy comes from scale, weight, line-height and spacing—not an unlicensed decorative face.

## Composition

- Desktop: centered 1240px content system, sticky glass header, compact top-level nav, asymmetric hero, 12-column-compatible grids.
- Tablet: compact navigation, two-column content only when each column has enough room.
- Mobile: 375px-first, fixed five-destination bottom navigation for authenticated members, safe-area padding, no horizontal page scroll, 44px minimum interactive targets.
- The Play Hub uses one focal action, then real account activity and quick links. The public feature grid uses asymmetric editorial composition with separate campaign, social-graph and result-release illustrations. It does not invent activity, XP, streaks, online status or social proof.

## Motion language

- Motion communicates navigation, focus, feedback, progress and real state changes.
- Use transform and opacity for transitions; native CSS first, no new motion dependency in the shell.
- Hero content remains visible on first paint. Scroll reveals are progressive enhancement only.
- Reduced-motion users receive static or near-static equivalents. No fake live pulse, infinite marquee or always-running canvas.
- Heavy future effects (arena/party scenes) must be lazy-mounted, have static SVG posters, pause off-screen and downgrade on low-power devices.

## Asset direction

Original self-hosted vector art: Eclipse Arena hero, Daily Pulse signal, Duel clash, League crown, Creator Studio canvas, Party Room portal, campaign forge, friend network and result reveal. Assets are geometric, high-contrast, compact SVGs with no external runtime or image request. Do not use copyrighted game characters, logos or screenshots.

## Component inventory

- Shared shell: premium header, active navigation, language selector, account controls, mobile bottom nav, footer.
- Primitive: NexoraIcon, button variants, eyebrow, text action, panel, status mark, empty state, error notice, owner-private question library panel.
- Member surfaces: Play Hub hero, activity stats, campaign list, attempt list, quick access panel, creator callout.
- Existing feature surfaces remain: campaign builder/player, community, friend graph, groups, private messages, notifications, profile, settings and legal pages.
- New product modules (Daily Pulse, Duels, Leagues, Party Rooms, Creator Studio expansion, progression) will be added only with real data contracts and server authorization.

## Always do

- One dominant action per view; use whitespace and type before borders.
- Use real server-backed values and label bounded/recent counts accurately.
- Provide loading, empty, error/retry, disabled, focus and success states.
- Preserve session checks, onboarding gates, RLS, private answer keys and private Appwrite media.
- Review 375 / 768 / 1440 widths and reduced-motion behavior.

## Never do

- No gradient text everywhere, three identical feature cards, emoji as icons, random glass panels or floating orbs without purpose.
- No fabricated player counts, XP, streaks, online dots, duel availability or league standings.
- No client-authoritative score, answer key, reward balance or countdown result.
- No raw secrets, public media bucket, unbounded Realtime channel or client table grant.
- No `transition: all`, no animation of layout properties, no high z-index escalation, no blanket body overflow masking.
- No paid service or dependency without a verified free-tier and license review.

## Assumptions log

- Product name remains Nexora; the connected Supabase project display name is MSginger and is the same project, not a separate database.
- Existing production Vercel project and canonical domain remain unchanged.
- Existing Next.js 16 / React 19 / Supabase / Appwrite stack remains; no new mandatory runtime dependency.
- Gold is reserved for primary actions, progress and meaningful achievements; violet provides secondary depth; cyan is reserved for real live states.
- Daily challenges use an explicitly configured user/account timezone policy when implemented; no browser-local reset logic will be trusted as the authority.
- New game modes are phased; a visually represented feature is not considered functional until its server-side flow, RLS and tests exist.
