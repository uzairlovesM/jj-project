import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('OAuth callback persists exchanged Supabase cookies on the dashboard redirect response', async () => {
  const callback = await read('app/auth/callback/route.ts');
  assert.match(callback, /request\.cookies\.set\(/, 'refresh the request cookie jar before returning');
  assert.match(callback, /response\.cookies\.set\(/, 'copy exchanged session cookies onto the redirect response');
  assert.match(callback, /Object\.entries\(headers \?\? \{\}\)/, 'preserve Supabase no-cache headers on the redirect response');
  assert.match(callback, /exchangeCodeForSession\(code\)/);
  assert.match(callback, /successUrl\s*=\s*new URL\(['"]\/dashboard['"]/, 'successful OAuth must land at the dashboard');
  assert.doesNotMatch(callback, /searchParams\.get\(['"]next['"]\)/, 'do not permit a callback parameter to send users back to the marketing route');
});

test('authenticated visitors are routed away from marketing and login entry points', async () => {
  const home = await read('app/page.tsx');
  const login = await read('app/login/page.tsx');
  const proxy = await read('lib/supabase/middleware.ts');
  assert.match(home, /auth\.getUser\(\)[\s\S]*redirect\(['"]\/dashboard['"]\)/);
  assert.match(login, /auth\.getUser\(\)[\s\S]*redirect\(['"]\/dashboard['"]\)/);
  assert.match(proxy, /getClaims\(\)/);
  assert.match(proxy, /redirectUrl\.pathname\s*=\s*['"]\/dashboard['"]/);
});

test('the shared brand navigation preserves the authenticated dashboard destination', async () => {
  const header = await read('components/site-header.tsx');
  const footer = await read('components/site-footer.tsx');
  assert.match(header, /href=\{signedIn\s*\?\s*['"]\/dashboard['"]\s*:\s*['"]\/['"]\}/);
  assert.match(footer, /initialSignedIn/);
  assert.match(footer, /initialSignedIn\s*\?\s*['"]\/dashboard['"]\s*:\s*['"]\/['"]/);
});


test('all signed-in product pages enforce session and onboarding gates', async () => {
  const protectedPages = [
    'app/dashboard/page.tsx', 'app/campaigns/new/page.tsx', 'app/campaigns/[id]/page.tsx',
    'app/community/page.tsx', 'app/friends/page.tsx', 'app/join/page.tsx', 'app/messages/page.tsx',
    'app/notifications/page.tsx', 'app/onboarding/page.tsx', 'app/profile/page.tsx',
    'app/profile/edit/page.tsx', 'app/profile/[username]/page.tsx', 'app/settings/page.tsx',
  ];
  for (const path of protectedPages) {
    const page = await read(path);
    assert.match(page, /auth\.getUser\(\)/, `${path} must verify the session on the server`);
    assert.match(page, /if \(!user\) redirect\(['"]\/login['"]\)/, `${path} must redirect anonymous visitors`);
    if (path !== 'app/onboarding/page.tsx') {
      assert.match(page, /redirect\(['"]\/onboarding['"]\)/, `${path} must gate unfinished profiles`);
    }
  }
});

test('support stays public and authenticated route destinations never fall back to marketing', async () => {
  const support = await read('app/support/page.tsx');
  const signOut = await read('app/login/actions.ts');
  const proxy = await read('lib/supabase/middleware.ts');
  assert.doesNotMatch(support, /auth\.getUser\(\)/);
  assert.match(signOut, /auth\.signOut\(\)/);
  assert.match(signOut, /redirect\(['"]\/['"]\)/, 'sign-out should return anonymous members to marketing');
  assert.match(proxy, /pathname === ['"]\/['"]/);
  assert.match(proxy, /pathname === ['"]\/login['"]/);
});


test('the repository release excludes the requested GitHub Actions configuration', () => {
  assert.equal(existsSync(new URL('../.github', import.meta.url)), false);
});

test('friend profile query fallbacks preserve the PostgREST error result shape', async () => {
  const friendsRoute = await read('app/api/friends/route.ts');
  assert.equal((friendsRoute.match(/Promise\.resolve\(\{\s*data:\s*\[\]\s+as\s+ProfileSummary\[\],\s*error:\s*null\s*\}\)/g) ?? []).length, 2,
    'empty friend-profile fallbacks must expose error:null like real PostgREST results, typed instead of any[]');
});

test('Supabase middleware safely handles a null getClaims data result', async () => {
  const middleware = await read('lib/supabase/middleware.ts');
  assert.match(middleware, /const\s*\{\s*data:\s*claimsData\s*\}\s*=\s*await\s+supabase\.auth\.getClaims\(\)/,
    'do not destructure claims from a possibly-null data object');
  assert.match(middleware, /const\s+claims\s*=\s*claimsData\?\.claims/,
    'read claims with null-safe optional chaining');
});
