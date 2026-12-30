import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('next.config.ts enables compression and keepAlive without aggressive long-term caching', () => {
  const cfg = read('next.config.ts');
  assert.match(cfg, /compress:\s*true/);
  assert.match(cfg, /keepAlive:\s*true/);
  assert.match(cfg, /minimumCacheTTL:\s*60/);
  assert.doesNotMatch(cfg, /2678400/);
  assert.doesNotMatch(cfg, /max-age=31536000/);
  assert.doesNotMatch(cfg, /stale-while-revalidate=604800/);
  assert.match(cfg, /image\/avif/);
  assert.match(cfg, /image\/webp/);
});

test('Appwrite media and campaign-cover routes disable caching and keep upstream timeout', () => {
  const media = read('app/api/media/[fileId]/route.ts');
  assert.match(media, /export const dynamic = 'force-dynamic'/);
  assert.match(media, /cache:\s*'no-store'/);
  assert.match(media, /private,\s*no-store,\s*no-cache,\s*must-revalidate/);
  assert.doesNotMatch(media, /force-cache/);
  assert.doesNotMatch(media, /immutable/);
  assert.match(media, /AbortSignal\.timeout\(8000\)/);

  const cover = read('app/api/campaign-cover/[fileId]/route.ts');
  assert.match(cover, /export const dynamic = 'force-dynamic'/);
  assert.match(cover, /cache:\s*'no-store'/);
  assert.match(cover, /private,\s*no-store,\s*no-cache,\s*must-revalidate/);
  assert.doesNotMatch(cover, /force-cache/);
  assert.doesNotMatch(cover, /stale-while-revalidate/);
  assert.match(cover, /AbortSignal\.timeout\(8000\)/);
});

test('service worker disables fetch caching, purges old nexora caches, and keeps push + Monetag intact', () => {
  const sw = read('public/sw.js');
  assert.doesNotMatch(sw, /addEventListener\('fetch'/);
  assert.doesNotMatch(sw, /nexora-static-v1/);
  assert.match(sw, /k\.startsWith\('nexora-'\)/);
  assert.match(sw, /caches\.delete\(k\)/);
  assert.match(sw, /self\.addEventListener\('push'/);
  assert.match(sw, /zoneId:\s*12514937/);
});
