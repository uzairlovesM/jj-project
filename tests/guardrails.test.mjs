import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const result = [];
  for (const entry of entries) {
    if (['node_modules', '.next', '.git', 'tests'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...await files(path));
    else if (/\.(ts|tsx|mjs|css)$/.test(entry.name)) result.push(path);
  }
  return result;
}

const sourceFiles = await files(root);
const source = await Promise.all(sourceFiles.map(async path => [path, await readFile(path, 'utf8') ]));

test('API routes never forward raw database/provider error messages', () => {
  const api = source.filter(([path]) => path.includes('/app/api/'));
  for (const [path, content] of api) {
    assert.doesNotMatch(content, /\b(?:error|privateError|memberError|messageError|attachError|payload)\??\.message\b/, `${path} contains a raw error-message response candidate`);
  }
});

test('authenticated entry routes redirect to the dashboard', () => {
  const home = source.find(([path]) => path.endsWith('/app/page.tsx'))?.[1] ?? '';
  const login = source.find(([path]) => path.endsWith('/app/login/page.tsx'))?.[1] ?? '';
  const proxy = source.find(([path]) => path.endsWith('/proxy.ts'))?.[1] ?? '';
  const sessionMiddleware = source.find(([path]) => path.endsWith('/lib/supabase/middleware.ts'))?.[1] ?? '';
  const callback = source.find(([path]) => path.endsWith('/app/auth/callback/route.ts'))?.[1] ?? '';
  assert.match(home, /auth\.getUser\(\)[\s\S]*redirect\('\/dashboard'\)/);
  assert.match(login, /auth\.getUser\(\)[\s\S]*redirect\('\/dashboard'\)/);
  assert.match(proxy, /refreshSupabaseSession\(request\)/);
  assert.match(sessionMiddleware, /pathname === '\/'/);
  assert.match(sessionMiddleware, /pathname === '\/login'/);
  assert.match(sessionMiddleware, /redirectUrl\.pathname = '\/dashboard'/);
  assert.match(callback, /'\/dashboard'/);
});

test('profile values are validated at both client and server boundaries', () => {
  const api = source.find(([path]) => path.endsWith('/app/api/profile/settings/route.ts'))?.[1] ?? '';
  const form = source.find(([path]) => path.endsWith('/app/settings/settings-form.tsx'))?.[1] ?? '';
  assert.match(api, /validateProfileSettings/);
  assert.match(form, /validateProfileSettings/);
  assert.match(api, /update_profile_settings/);
  assert.match(api, /const \{ data, error \} = await supabase\.rpc\('update_profile_settings_v2'/);
  assert.match(api, /effectiveStrangerMessagePolicy:\s*data/);
});

test('support route uses the supplied support address and is in shared navigation', () => {
  const support = source.find(([path]) => path.endsWith('/app/support/page.tsx'))?.[1] ?? '';
  const header = source.find(([path]) => path.endsWith('/components/site-header.tsx'))?.[1] ?? '';
  const footer = source.find(([path]) => path.endsWith('/components/site-footer.tsx'))?.[1] ?? '';
  assert.match(support, /Waheed786dar@gmail\.com/);
  assert.match(header, /href:\s*'\/support'/);
  assert.match(footer, /href="\/support"/);
  const sessionMiddleware = source.find(([path]) => path.endsWith('/lib/supabase/middleware.ts'))?.[1] ?? '';
  assert.doesNotMatch(sessionMiddleware, /pathname === '\/support'/, 'support must remain available without authentication');
});

test('shared responsive and focus styles cover the mobile message overflow class', () => {
  const css = source.find(([path]) => path.endsWith('/app/globals.css'))?.[1] ?? '';
  assert.match(css, /\.messages-grid[\s\S]*minmax\(0,1fr\)/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(css, /:focus-visible[\s\S]*outline:\s*3px/);
  assert.match(css, /max-width:\s*380px/);
});

test('single typography tokens replace the previous serif display override', () => {
  const css = source.find(([path]) => path.endsWith('/app/globals.css'))?.[1] ?? '';
  const uiSources = source.filter(([path]) => (path.includes('/app/') || path.includes('/components/')) && !path.endsWith('/app/layout.tsx'));
  const text = uiSources.map(([, content]) => content).join('\n');
  assert.match(css, /--font-body:\s*var\(--font-lato\)/);
  assert.match(css, /--font-display:\s*var\(--font-lato\)/);
  assert.match(css, /--font-arabic:\s*var\(--font-noto-naskh\)/);
  assert.doesNotMatch(text, /Lato|fontFamily\s*:/);
  assert.doesNotMatch(css, /font-family:\s*(?:Georgia|'Times New Roman'|serif);/i, 'UI headings must not reintroduce a separate serif display family');
});

test('native report dialog and global loading/error states exist', () => {
  const report = source.find(([path]) => path.endsWith('/components/report-button.tsx'))?.[1] ?? '';
  const error = source.find(([path]) => path.endsWith('/app/error.tsx'))?.[1] ?? '';
  const loading = source.find(([path]) => path.endsWith('/app/loading.tsx'))?.[1] ?? '';
  assert.match(report, /<dialog/);
  assert.match(report, /showModal\(\)/);
  assert.match(error, /reset/);
  assert.match(loading, /role="status"/);
});

test('placeholders and environment secrets are absent from source', () => {
  const joined = source.map(([, content]) => content).join('\n');
  assert.doesNotMatch(joined, /Lorem ipsum|John Doe|user@example\.com|Company Name|\$0\.00|Your text here/);
  assert.doesNotMatch(joined, /(?:sk_live_|service_role_key\s*=|APPWRITE_API_KEY\s*=\s*['"])/i);
});

test('campaign cover upload and chat components have no malformed or duplicate declarations', () => {
  const cover = source.find(([path]) => path.endsWith('/app/api/appwrite/campaign-cover/route.ts'))?.[1] ?? '';
  const chat = source.find(([path]) => path.endsWith('/app/messages/chat-panel.tsx'))?.[1] ?? '';
  assert.match(cover, /export async function POST\(request: Request\)/);
  assert.doesNotMatch(cover, /^\s*if\s*\(\s*!file\.type/m);
  assert.equal((chat.match(/import \{\s*ReportButton\s*\}/g) ?? []).length, 1);
  assert.doesNotMatch(chat, /maxLength=\{10000\}[^>]*maxLength=\{10000\}/);
});

test('homepage preview artwork does not imply fake live user metrics', () => {
  const home = source.find(([path]) => path.endsWith('/app/home-client.tsx'))?.[1] ?? '';
  assert.match(home, /CAMPAIGN PREVIEW/);
  assert.match(home, /ONE QUESTION/);
  assert.doesNotMatch(home, /4 friends joined|Questions in progress|50K\+ Active Users|100K\+ Successful Campaigns/);
});


test('production fonts are self-hosted and the build does not depend on Google Fonts', async () => {
  const layout = source.find(([path]) => path.endsWith('/app/layout.tsx'))?.[1] ?? '';
  assert.match(layout, /next\/font\/local/);
  assert.doesNotMatch(layout, /next\/font\/google/);
  for (const file of ['lato-regular-subset.woff2', 'lato-bold-subset.woff2', 'noto-naskh-arabic-subset.woff2']) {
    const { stat } = await import('node:fs/promises');
    const info = await stat(new URL(`../public/fonts/${file}`, import.meta.url));
    assert.ok(info.size > 1024, `${file} should be a real font asset`);
  }
});

test('short-lived UI timers and friend list loads have cleanup or abort handling', () => {
  const copy = source.find(([path]) => path.endsWith('/components/copy-button.tsx'))?.[1] ?? '';
  const friends = source.find(([path]) => path.endsWith('/app/friends/friends-client.tsx'))?.[1] ?? '';
  assert.match(copy, /useEffect\(\(\)\s*=>\s*\(\)\s*=>/);
  assert.match(copy, /clearTimeout\(resetTimer\.current\)/);
  assert.match(friends, /new AbortController\(\)/);
  assert.match(friends, /load\('',\s*controller\.signal\)/);
});
