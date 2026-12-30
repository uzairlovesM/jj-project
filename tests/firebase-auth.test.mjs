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
