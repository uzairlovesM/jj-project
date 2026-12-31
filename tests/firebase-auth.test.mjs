import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('public Firebase config targets nexora-516319 without any private secrets', () => {
  const cfg = read('lib/firebase/config.ts');
  assert.match(cfg, /nexora-516319/);
  assert.match(cfg, /nexora-516319\.firebaseapp\.com/);
  assert.match(cfg, /NEXT_PUBLIC_FIREBASE_API_KEY/);
  assert.doesNotMatch(cfg, /private_key/i);
  assert.doesNotMatch(cfg, /BEGIN PRIVATE KEY/);
  assert.doesNotMatch(cfg, /client_email/i);
});

test('Firebase ID token verifier enforces RS256, iss, aud, exp, auth_time, and server-only guard', () => {
  const verifier = read('lib/firebase/verify.ts');
  assert.match(verifier, /typeof window !== 'undefined'/);
  assert.match(verifier, /header\.alg !== 'RS256'/);
  assert.match(verifier, /securetoken\.google\.com/);
  assert.match(verifier, /payload\.aud !== expectedProjectId/);
  assert.match(verifier, /payload\.exp <= nowSec/);
  assert.match(verifier, /requireRecentAuth/);
  assert.match(verifier, /verify\('RSA-SHA256'/);
});

test('Next.js DAL uses timing-safe HMAC-SHA256 sealed session cookies and React cache()', () => {
  const dal = read('lib/dal/auth.ts');
  assert.match(dal, /typeof window !== 'undefined'/);
  assert.match(dal, /createHmac\('sha256'/);
  assert.match(dal, /timingSafeEqualStrings/);
  assert.match(dal, /cache\(async/);
  assert.match(dal, /nx_fb_session/);
});

test('Firebase session API route enforces Origin CSRF check, rate limiting, httpOnly cookies, and no-store headers', () => {
  const route = read('app/api/auth/firebase/session/route.ts');
  assert.match(route, /export const dynamic = 'force-dynamic'/);
  assert.match(route, /isAllowedOrigin\(request\)/);
  assert.match(route, /checkRateLimit\(/);
  assert.match(route, /requireRecentAuth:\s*true/);
  assert.match(route, /httpOnly:\s*true/);
  assert.match(route, /sameSite:\s*'lax'/);
  assert.match(route, /PRIVATE_NO_STORE_HEADERS/);
});

test('FirebaseEmailForm uses Firebase built-in VERIFY_EMAIL click-link with zero browser storage', () => {
  const form = read('app/login/firebase-email-form.tsx');
  assert.doesNotMatch(form, /localStorage/);
  assert.doesNotMatch(form, /sessionStorage/);
  assert.match(form, /\/api\/auth\/firebase\/session/);
  assert.match(form, /VERIFY_EMAIL/);
  assert.match(form, /PASSWORD_RESET/);
  assert.match(form, /Invalid email or password/);

  const login = read('app/login/page.tsx');
  assert.match(login, /verifyFirebaseSession/);
  assert.match(login, /FirebaseEmailForm/);
});

test('Firebase profile link helper handles idempotency, race guard, unique conflicts, and dual-auth resolution', () => {
  const helper = read('lib/dal/firebase-profile.ts');
  assert.match(helper, /typeof window !== 'undefined'/);
  assert.match(helper, /existing\.firebase_uid === firebaseUid/);
  assert.match(helper, /\.is\('firebase_uid', null\)/);
  assert.match(helper, /'23505'/);
  assert.match(helper, /resolveNexoraActor/);
  assert.match(helper, /firebase_unlinked/);

  const route = read('app/api/auth/firebase/link-profile/route.ts');
  assert.match(route, /isAllowedOrigin\(request\)/);
  assert.match(route, /checkRateLimit\(/);
  assert.match(route, /PRIVATE_NO_STORE_HEADERS/);
  assert.match(route, /status:\s*409/);
});

test('Settings page wires FirebaseLinkCard without browser storage or leaked raw UIDs', () => {
  const card = read('app/settings/firebase-link-card.tsx');
  assert.doesNotMatch(card, /localStorage/);
  assert.doesNotMatch(card, /sessionStorage/);
  assert.match(card, /\/api\/auth\/firebase\/link-profile/);
  assert.match(card, /Link Firebase Account/);

  const page = read('app/settings/page.tsx');
  assert.match(page, /verifyFirebaseSession/);
  assert.match(page, /FirebaseLinkCard/);
  assert.match(page, /maskUid/);
});

test('Friends API and page use dual-auth DAL with explicit BYPASSRLS block and ownership guards', () => {
  const api = read('app/api/friends/route.ts');
  assert.match(api, /export const dynamic = 'force-dynamic'/);
  assert.match(api, /resolveNexoraActor/);
  assert.match(api, /PROFILE_NOT_LINKED/);
  assert.match(api, /actor\.isAdminClient/);
  assert.match(api, /nexora_blocks/);
  assert.match(api, /\.eq\('addressee_id', userId\)/);
  assert.doesNotMatch(api, /function getAdminClient/);

  const page = read('app/friends/page.tsx');
  assert.match(page, /getAuthenticatedFirebaseContext/);
  assert.match(page, /if \(!user\) redirect\('\/login'\)/);
});
