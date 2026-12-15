import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('Appwrite Web SDK is pinned and the root app starts one production tracker', async () => {
  const pkg = JSON.parse(await read('package.json'));
  const analytics = await read('lib/appwrite/analytics.ts');
  const bootstrap = await read('components/appwrite-analytics.tsx');
  const layout = await read('app/layout.tsx');

  assert.equal(pkg.dependencies.appwrite, '30.0.0');
  assert.match(analytics, /from ['"]appwrite['"]/);
  assert.match(analytics, /new Client\(\)/);
  assert.match(analytics, /https:\/\/sgp\.cloud\.appwrite\.io\/v1/);
  assert.match(analytics, /69f4c0c3002facef0299/);
  assert.match(analytics, /6b1a09910015016ca6c5/);
  assert.match(analytics, /nexora-xi-pied\.vercel\.app/);
  assert.match(analytics, /new Tracking\(new Analytics\(client\),\s*ANALYTICS_PROPERTY_ID\)/);
  assert.match(analytics, /\.start\(\)/);
  assert.match(analytics, /enableAutoDownloadTracking\(\)/);
  assert.match(analytics, /started/);
  assert.match(bootstrap, /useEffect/);
  assert.match(bootstrap, /startAppwriteAnalytics/);
  assert.match(layout, /<AppwriteAnalytics\s*\/>/);
});

test('Appwrite analytics respects Do Not Track and never exposes the media API key', async () => {
  const analytics = await read('lib/appwrite/analytics.ts');
  assert.doesNotMatch(analytics, /respectDoNotTrack\s*:\s*false/);
  assert.doesNotMatch(analytics, /APPWRITE_API_KEY|X-Appwrite-Key/);
  assert.match(analytics, /typeof window/);
});

test('Nexora sends only useful snake_case product events after successful actions', async () => {
  const eventNames = [
    'signup_completed', 'campaign_published', 'campaign_joined',
    'campaign_attempt_started', 'campaign_attempt_submitted',
    'friend_request_sent', 'message_sent', 'message_attachment_sent', 'profile_updated', 'profile_cover_uploaded', 'question_bank_item_saved',
  ];
  const analytics = await read('lib/appwrite/analytics.ts');
  for (const name of eventNames) assert.ok(analytics.includes(`'${name}'`), `missing event ${name}`);

  const expectations = [
    ['app/onboarding/onboarding-form.tsx', /response\.ok[\s\S]*?signup_completed/],
    ['app/campaigns/new/campaign-builder.tsx', /response\.ok[\s\S]*?campaign_published/],
    ['app/join/join-form.tsx', /response\.ok[\s\S]*?campaign_joined/],
    ['app/campaigns/[id]/components/start-attempt.tsx', /response\.ok[\s\S]*?campaign_attempt_started/],
    ['app/campaigns/[id]/components/campaign-player.tsx', /response\.ok[\s\S]*?campaign_attempt_submitted/],
    ['app/friends/friends-client.tsx', /response\.ok[\s\S]*?friend_request_sent/],
    ['app/messages/chat-panel.tsx', /sendError[\s\S]*?message_sent/],
    ['app/profile/edit/profile-edit-form.tsx', /response\.ok[\s\S]*?profile_updated/],
    ['app/profile/edit/profile-edit-form.tsx', /coverResponse\.ok[\s\S]*?profile_cover_uploaded/],
    ['app/campaigns/new/campaign-builder.tsx', /response\.ok[\s\S]*?question_bank_item_saved/],
  ];
  for (const [file, pattern] of expectations) {
    const source = await read(file);
    assert.match(source, pattern, `${file} should emit its event only after the write succeeds`);
  }
});

test('analytics disclosure explains collection, no cookies, anonymous mode and DNT', async () => {
  const privacy = await read('app/privacy/page.tsx');
  assert.match(privacy, /Appwrite Analytics/);
  assert.match(privacy, /Do Not Track/);
  assert.match(privacy, /without cookies/i);
  assert.match(privacy, /does not store IP addresses/i);
  assert.match(privacy, /Identify signed-in users.*off/i);
});
