# Nexora V7.1 — production deployment receipt

Date: 10 December 2026
Canonical origin: `https://nexora-xi-pied.vercel.app`

## Vercel

- Project: `nexora` (`prj_C6gX30uXVHHzt9inhN413ltQhnIW`)
- Deployment: `dpl_y8dDohYsxX8E5xBB65v8LdXTYzFq`
- Deployment URL: `https://nexora-f5mnb61qg-uzairlovesms-projects.vercel.app`
- Target/status: Production / `READY`
- Assigned aliases include `nexora-xi-pied.vercel.app` and `nexora-uzairlovesms-projects.vercel.app`
- Build: Next.js 16.4.6, `next build --webpack`
- Install: 422 packages installed; 429 audited; 0 vulnerabilities
- Build gates: optimized compilation passed; TypeScript passed; 26/26 static pages generated; deployment traces completed

## Appwrite Analytics first event

- Project: `69f4c0c3002facef0299`
- Property: `Nexora` (`6b1a09910015016ca6c5`)
- Web origin allow-list: `https://nexora-xi-pied.vercel.app`
- Property enabled; type `web`; `identifyUsers: false`
- Property `firstAccessedAt` / `accessedAt`: `2026-12-10T02:59:54.591+00:00`
- Event-name metric: `pageview`
- First/last event seen: `2026-12-10T02:59:54.000+00:00`
- Aggregate 1-day metrics after the real browser visit: **1 visitor, 1 session, 1 pageview, 1 event**

The site was opened in a headed Chrome browser on the canonical production origin. Appwrite's metrics read-back verified delivery. The first pageview is confirmed; custom product events have source-level regression coverage but have not all been observed live by exercising each corresponding product action.

## Remaining checks

- Run `npm run lint` and the full Playwright E2E suite in CI or a local environment with dependencies installed.
- Re-run PageSpeed Insights / Lighthouse after release; the uploaded PageSpeed screenshots remain the pre-release baseline.
- Exercise each custom action (signup, campaign, friend request, messaging and profile updates) and verify its corresponding event in Appwrite.
