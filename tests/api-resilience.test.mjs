import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('backend API routes use safe JSON parsing, UUID validation, rate limiting, and private no-store headers', async () => {
  const apiUtils = await read('lib/api-utils.ts');
  const reports = await read('app/api/reports/route.ts');
  const join = await read('app/api/join/route.ts');
  const attempt = await read('app/api/campaigns/[id]/attempt/route.ts');
  const submit = await read('app/api/campaigns/[id]/submit/route.ts');
  const answers = await read('app/api/campaigns/[id]/answers/route.ts');
  const leaderboard = await read('app/api/campaigns/[id]/leaderboard/route.ts');
  const release = await read('app/api/campaigns/[id]/release/route.ts');
  const review = await read('app/api/campaigns/[id]/review/route.ts');
  const conversations = await read('app/api/conversations/route.ts');
  const friends = await read('app/api/friends/route.ts');
  const settings = await read('app/api/profile/settings/route.ts');
  const middleware = await read('lib/supabase/middleware.ts');

  assert.match(apiUtils, /export function isValidUuid/);
  assert.match(apiUtils, /export async function parseJsonObject/);
  assert.match(apiUtils, /export function checkRateLimit/);
  assert.match(reports, /parseJsonObject/);
  assert.match(reports, /body\.id === user\.id/);
  assert.match(reports, /checkRateLimit/);
  assert.match(join, /parseJsonObject/);
  assert.match(join, /checkRateLimit/);
  assert.match(attempt, /isValidUuid/);
  assert.match(submit, /isValidUuid/);
  assert.match(answers, /isValidUuid/);
  assert.match(answers, /parseJsonObject/);
  assert.match(leaderboard, /isValidUuid/);
  assert.match(release, /isValidUuid/);
  assert.match(review, /isValidUuid/);
  assert.match(conversations, /parseJsonObject/);
  assert.match(conversations, /checkRateLimit/);
  assert.match(friends, /parseJsonObject/);
  assert.match(friends, /checkRateLimit/);
  assert.match(settings, /parseJsonObject/);
  assert.match(middleware, /pathname\.startsWith\('\/api\/'\)/);
  assert.match(middleware, /private, no-store, max-age=0/);
});
