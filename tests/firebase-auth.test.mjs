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

test('FirebaseEmailForm never writes tokens to browser storage and supports 6-digit OTP verification', () => {
  const form = read('app/login/firebase-email-form.tsx');
  assert.doesNotMatch(form, /localStorage/);
  assert.doesNotMatch(form, /sessionStorage/);
  assert.match(form, /\/api\/auth\/firebase\/session/);
  assert.match(form, /\/api\/auth\/otp\/send/);
  assert.match(form, /\/api\/auth\/otp\/verify/);
  assert.match(form, /autoComplete="one-time-code"/);
  assert.match(form, /Invalid email or password/);

  const login = read('app/login/page.tsx');
  assert.match(login, /verifyFirebaseSession/);
  assert.match(login, /FirebaseEmailForm/);
});

test('6-digit OTP backend uses CSPRNG, HMAC hashing, timing-safe verify, lockout, and luxury HTML email', () => {
  const otp = read('lib/auth/otp.ts');
  assert.match(otp, /randomInt\(100000,\s*1000000\)/);
  assert.doesNotMatch(otp, /Math\.random/);
  assert.match(otp, /timingSafeEqualStrings/);
  assert.match(otp, /OTP_MAX_ATTEMPTS = 5/);

  const tpl = read('lib/email/otp-template.ts');
  assert.match(tpl, /#110d1b/);
  assert.match(tpl, /#e6c15a/);
  assert.match(tpl, /Never share this code/);
  assert.match(tpl, /buildOtpEmailText/);

  const sendRoute = read('app/api/auth/otp/send/route.ts');
  assert.match(sendRoute, /isAllowedOrigin\(request\)/);
  assert.match(sendRoute, /RESEND_API_KEY/);
  assert.match(sendRoute, /RESEND_COOLDOWN_SECONDS = 60/);

  const verifyRoute = read('app/api/auth/otp/verify/route.ts');
  assert.match(verifyRoute, /isAllowedOrigin\(request\)/);
  assert.match(verifyRoute, /attemptsRemaining/);
  assert.match(verifyRoute, /OTP_VERIFIED_COOKIE/);
});
