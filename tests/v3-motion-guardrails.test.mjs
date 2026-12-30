import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('nexora-v3-motion.css is wired into root layout with motion safety and high contrast', () => {
  const layout = read('app/layout.tsx');
  assert.match(layout, /import\s+['"]\.\/nexora-v3-motion\.css['"];/);

  const css = read('app/nexora-v3-motion.css');
  assert.match(css, /@view-transition\s*\{\s*navigation:\s*auto;/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /prefers-contrast:\s*more/);
  assert.match(css, /animation-timeline:\s*view\(\)/);
  assert.match(css, /@property\s+--nx-beam-angle/);
});

test('design system and v3 motion stylesheets avoid transition: all', () => {
  for (const rel of ['app/nexora-design-system.css', 'app/nexora-v3-motion.css']) {
    const css = read(rel);
    assert.doesNotMatch(css, /transition\s*:\s*all\b/i, `${rel} must not use transition: all`);
    assert.doesNotMatch(css, /\btransition-all\b/i, `${rel} must not use transition-all`);
  }
});

test('next.config.ts does not use removed experimental.viewTransition flag on Next.js 16', () => {
  const nextConfig = read('next.config.ts');
  assert.doesNotMatch(nextConfig, /viewTransition\s*:/);
});

test('SpotlightGrid cleans up pointer listeners and animation frames', () => {
  const src = read('components/spotlight-grid.tsx');
  assert.match(src, /cancelAnimationFrame/);
  assert.match(src, /removeEventListener\(['"]pointermove['"]/);
  assert.match(src, /removeEventListener\(['"]pointerleave['"]/);
});

test('arena and community loading skeletons exist and use shimmer class', () => {
  for (const rel of ['app/arena/loading.tsx', 'app/community/loading.tsx']) {
    const src = read(rel);
    assert.match(src, /nx-skeleton/);
    assert.match(src, /aria-busy="true"/);
  }
});

test('Phase 3 primitives exist and CommunityClient uses SpotlightGrid', () => {
  const css = read('app/nexora-v3-motion.css');
  for (const cls of ['nx-eq-bars', 'nx-flip', 'nx-podium-1', 'nx-timer-urgent', 'nx-ripple-ring']) {
    assert.ok(css.includes(cls), `Missing ${cls} in nexora-v3-motion.css`);
  }
  const community = read('app/community/community-client.tsx');
  assert.match(community, /SpotlightGrid/);
  assert.match(community, /nx-spotlight-card/);
  assert.match(community, /nx-border-beam/);
});

test('Phase 4 RTL Urdu, logical CSS, gold gradient, and print rules are present', () => {
  const ds = read('app/nexora-design-system.css');
  assert.match(ds, /inset-inline-start:\s*0;/);

  const css = read('app/nexora-v3-motion.css');
  assert.match(css, /\[dir=['"]rtl['"]\]/);
  assert.match(css, /@media\s+print/);
  assert.match(css, /nx-text-gold-gradient/);
  assert.match(css, /nx-rtl-flip/);
  assert.doesNotMatch(css, /transition\s*:\s*all\b/i);
});

test('Phase 5 security headers, OAuth hardening, and split-screen login redesign exist', () => {
  const mw = read('lib/supabase/middleware.ts');
  assert.match(mw, /X-Content-Type-Options/);
  assert.match(mw, /X-Frame-Options/);
  assert.match(mw, /Referrer-Policy/);
  assert.match(mw, /Permissions-Policy/);

  const cb = read('app/auth/callback/route.ts');
  assert.match(cb, /no-referrer/);
  assert.match(cb, /code\.length <= 512/);

  const login = read('app/login/page.tsx');
  assert.match(login, /nx-auth-shell/);
  assert.match(login, /nx-border-beam/);
  assert.match(login, /nx-google-cta/);
});
