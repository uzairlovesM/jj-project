import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('Eclipse Arena tokens define the shared semantic palette and responsive scale', async () => {
  const tokens = await read('styles/tokens.css');
  assert.match(tokens, /--color-bg:\s*var\(--nexora-night\)/);
  assert.match(tokens, /--color-accent:\s*var\(--nexora-gold\)/);
  assert.match(tokens, /--nexora-gold:\s*#ffd700/i);
  assert.match(tokens, /--z-mobile-nav:\s*30/);
});

test('authenticated navigation provides five real product destinations and active state', async () => {
  const header = await read('components/site-header.tsx');
  assert.match(header, /href: '\/dashboard'/);
  assert.match(header, /href: '\/community'/);
  assert.match(header, /href: '\/campaigns\/new'/);
  assert.match(header, /href: '\/friends'/);
  assert.match(header, /href: '\/messages'/);
  assert.match(header, /aria-current=\{isActive\(pathname, item\.href\) \? 'page' : undefined\}/);
  assert.match(header, /aria-label="Main mobile navigation"/);
});

test('dashboard metrics are honestly labelled as bounded recent windows', async () => {
  const dashboard = await read('app/dashboard/page.tsx');
  assert.match(dashboard, /limit\(12\)/);
  assert.match(dashboard, /limit\(8\)/);
  assert.match(dashboard, /Recent campaigns/);
  assert.match(dashboard, /Last 12/);
  assert.match(dashboard, /Recent completions/);
  assert.match(dashboard, /Last 8 attempts/);
  assert.doesNotMatch(dashboard, /50K\+|100K\+|\bXP\b|\bStreak\b|Online now/i);
});

test('dashboard keeps real campaign, join, community, friends and messaging actions', async () => {
  const dashboard = await read('app/dashboard/page.tsx');
  for (const route of ['/campaigns/new', '/join', '/community', '/friends', '/messages']) {
    assert.ok(dashboard.includes(`href="${route}"`) || dashboard.includes(`href={\`${route}`), `missing ${route}`);
  }
  assert.match(dashboard, /Continue playing/);
  assert.match(dashboard, /Explore challenges/);
  assert.match(dashboard, /Your play history starts here/);
});

test('custom art is local, vector-based and contains no remote references', async () => {
  const art = ['eclipse-arena', 'daily-pulse', 'duel-signal', 'league-crown', 'creator-studio', 'party-room'];
  for (const name of art) {
    const svg = await read(`public/art/${name}.svg`);
    assert.match(svg, /^<svg\s/);
    assert.doesNotMatch(svg, /(?:href|url)=["']?https?:\/\//i, `${name} must not hotlink assets`);
    assert.match(svg.trimEnd(), /<\/svg>$/);
  }
});

test('new motion respects reduced motion and avoids transition-all', async () => {
  const css = await read('app/globals.css');
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*\.dashboard-row-action/);
  assert.doesNotMatch(css, /transition:\s*all\b/i);
  assert.match(css, /@media\s*\(max-width:\s*620px\)/);
  assert.match(css, /@media\s*\(max-width:\s*360px\)/);
});

test('public feature grid uses original art with differentiated composition', async () => {
  const home = await read('app/home-client.tsx');
  const css = await read('app/globals.css');
  for (const asset of ['campaign-forge.webp', 'friend-network.webp', 'result-reveal.webp']) {
    assert.ok(home.includes(asset), `homepage should use ${asset}`);
  }
  assert.match(css, /\.feature-forge\s*\{[^}]*grid-row:\s*span 2/s);
  assert.match(css, /\.feature-circle\s*\{/);
  assert.match(css, /\.feature-reveal\s*\{/);
});

test('shared footer preserves public policy and support destinations', async () => {
  const footer = await read('components/site-footer.tsx');
  for (const route of ['/topics', '/community', '/support', '/privacy', '/terms']) {
    assert.ok(footer.includes(`href="${route}"`), `footer missing ${route}`);
  }
  assert.match(footer, /mailto:\$\{SUPPORT_EMAIL\}/);
});

test('new V7.3 expansion art is local, vector-based and wired across pages', async () => {
  const newArt = ['community-square', 'question-vault', 'empty-horizon', 'join-portal'];
  for (const name of newArt) {
    const svg = await read(`public/art/${name}.svg`);
    assert.match(svg, /^<svg\s/);
    assert.doesNotMatch(svg, /(?:href|url)=["']?https?:\/\//i, `${name} must not hotlink assets`);
    assert.match(svg.trimEnd(), /<\/svg>$/);
  }
  const home = await read('app/home-client.tsx');
  for (const modeArt of ['creator-studio.webp', 'community-square.webp', 'daily-pulse.webp', 'duel-signal.webp', 'league-crown.webp', 'party-room.webp']) {
    assert.ok(home.includes(modeArt), `homepage should wire ${modeArt}`);
  }
  const community = await read('app/community/community-client.tsx');
  assert.ok(community.includes('community-square.webp'));
  assert.ok(community.includes('empty-horizon.webp'));
  const joinPage = await read('app/join/page.tsx');
  assert.ok(joinPage.includes('join-portal.webp'));
  const bankPanel = await read('components/question-bank-panel.tsx');
  assert.ok(bankPanel.includes('question-vault.webp'));
});

test('community client supports search, category filtering and pacing controls', async () => {
  const community = await read('app/community/community-client.tsx');
  assert.match(community, /id="community-search"/);
  assert.match(community, /id="community-timing"/);
  assert.match(community, /id="community-sort"/);
  assert.match(community, /aria-label="Filter by category"/);
});

test('campaign player exposes live progress bar and selected option states', async () => {
  const player = await read('app/campaigns/[id]/components/campaign-player.tsx');
  assert.match(player, /aria-label="Attempt progress"/);
  assert.match(player, /player-option-card/);
  assert.match(player, /player-timer-pill/);
});

test('interactive quiz options separate radio dot and full-width text label classes', async () => {
  const home = await read('app/home-client.tsx');
  const player = await read('app/campaigns/[id]/components/campaign-player.tsx');
  const css = await read('app/globals.css');
  assert.match(home, /className="answer-dot"/);
  assert.match(home, /className="answer-label"/);
  assert.match(player, /className="answer-label"/);
  assert.match(css, /\.answer-line\s+\.answer-label\s*\{[^}]*width:\s*auto/s);
});
