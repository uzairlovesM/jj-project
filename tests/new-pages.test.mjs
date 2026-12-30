import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('new 3D components OrbitalRings and TiltCard exist with safe reduced-motion styling', () => {
  const rings = read('components/orbital-rings.tsx');
  assert.match(rings, /nx-orbital-spin/);
  assert.match(rings, /preserve-3d/);

  const tilt = read('components/tilt-card.tsx');
  assert.match(tilt, /nx-tilt-card/);
  assert.match(tilt, /pointerType !== 'mouse'/);
});

test('new pages /daily, /leaderboard, /achievements, and /status exist and use luxury primitives', () => {
  assert.match(read('app/daily/daily-client.tsx'), /OrbitalRings/);
  assert.match(read('app/daily/daily-client.tsx'), /TiltCard/);
  assert.match(read('app/leaderboard/page.tsx'), /nx-podium-1/);
  assert.match(read('app/achievements/page.tsx'), /nx-flip/);
  assert.match(read('app/status/status-client.tsx'), /nexora-health/);
});

test('command palette includes all 4 new pages', () => {
  const cp = read('components/command-palette.tsx');
  for (const href of ['/daily', '/leaderboard', '/achievements', '/status']) {
    assert.ok(cp.includes(`'${href}'`), `Missing ${href} in command-palette.tsx`);
  }
});
