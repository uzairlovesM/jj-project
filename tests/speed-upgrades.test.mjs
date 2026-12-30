import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('next.config.ts enables compression, keepAlive, AVIF/WebP, and 31-day image cache TTL', () => {
  const cfg = read('next.config.ts');
  assert.match(cfg, /compress:\s*true/);
  assert.match(cfg, /keepAlive:\s*true/);
  assert.match(cfg, /minimumCacheTTL:\s*2678400/);
  assert.match(cfg, /image\/avif/);
  assert.match(cfg, /image\/webp/);
});

test('Appwrite media and campaign-cover routes use private caching and upstream timeout', () => {
  const media = read('app/api/media/[fileId]/route.ts');
  assert.match(media, /private,\s*max-age=86400,\s*immutable/);
  assert.match(media, /AbortSignal\.timeout\(8000\)/);

  const cover = read('app/api/campaign-cover/[fileId]/route.ts');
  assert.match(cover, /private,\s*max-age=86400,\s*stale-while-revalidate=604800/);
  assert.match(cover, /AbortSignal\.timeout\(8000\)/);
});

test('service worker caches immutable static assets only and keeps push + Monetag intact', () => {
  const sw = read('public/sw.js');
  assert.match(sw, /nexora-static-v1/);
  assert.match(sw, /\/_next\/static\//);
  assert.match(sw, /\/fonts\//);
  assert.match(sw, /\/art\//);
  assert.match(sw, /url\.pathname\.startsWith\('\/api\/'\)/);
  assert.match(sw, /zoneId:\s*12514937/);
});
