import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('privacy and terms routes are published and linked from the shared footer', async () => {
  const privacy = await read('app/privacy/page.tsx');
  const terms = await read('app/terms/page.tsx');
  const footer = await read('components/site-footer.tsx');
  assert.match(privacy, /Privacy Policy/);
  assert.match(privacy, /Supabase/);
  assert.match(privacy, /Appwrite/);
  assert.match(privacy, /Google/);
  assert.match(terms, /Terms of Service/);
  assert.match(terms, /13/);
  assert.match(footer, /href="\/privacy"/);
  assert.match(footer, /href="\/terms"/);
  const legalComponent = await read('components/legal-document.tsx');
  assert.match(legalComponent, /href="\/privacy"/);
  assert.match(legalComponent, /href="\/terms"/);
});

test('generated Nexora art is the image referenced by the homepage and profile cover fallback', async () => {
  const home = await read('app/home-client.tsx');
  const profile = await read('app/profile/page.tsx');
  assert.match(home, /nexora-hero-orbit\.webp/);
  assert.match(profile, /nexora-hero-orbit\.webp/);
  assert.equal(existsSync(new URL('../public/nexora-hero-orbit.webp', import.meta.url)), true);
  assert.equal(existsSync(new URL('../public/nexora-hero-orbit.png', import.meta.url)), true);
  const webp = await readFile(new URL('../public/nexora-hero-orbit.webp', import.meta.url));
  assert.equal(webp.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(webp.subarray(8, 12).toString('ascii'), 'WEBP');
  assert.ok(webp.length < 250_000, 'the production hero should remain optimized');
});

test('profile editing exposes website, location and a cover image upload', async () => {
  const editPage = await read('app/profile/edit/page.tsx');
  const form = await read('app/profile/edit/profile-edit-form.tsx');
  const api = await read('app/api/profile/cover/route.ts');
  assert.match(editPage, /website_url/);
  assert.match(editPage, /location_label/);
  assert.match(form, /websiteUrl/);
  assert.match(form, /locationLabel/);
  assert.match(form, /type="file"/);
  assert.match(api, /update_profile_cover/);
  assert.match(api, /const previousCoverId/);
  assert.match(api, /method: 'DELETE'/);
  assert.match(api, /ownerPrefix = user\.id/);
  const coverMigration = await read('supabase/migrations/20261203023351_profile_cover_owner_binding.sql');
  assert.match(coverMigration, /left\(p_cover_file_id, 16\) <> v_user_prefix/);
});

test('own public profile shows an edit action instead of social actions against itself', async () => {
  const page = await read('app/profile/[username]/page.tsx');
  assert.match(page, /isOwnProfile\s*=\s*profile\.id\s*===\s*user\.id/);
  assert.match(page, /isOwnProfile\s*\?\s*<Link href="\/profile\/edit"/);
  assert.match(page, /Edit profile/);
});

test('profile database extensions keep privileged functions private behind invoker RPCs', async () => {
  const migration = await read('supabase/migrations/20261203022944_private_definer_rpc_wrappers.sql');
  assert.match(migration, /create or replace function private\.block_profile/);
  assert.match(migration, /create or replace function public\.block_profile[\s\S]*?security invoker/i);
  assert.match(migration, /revoke all on function public\.block_profile\(uuid\) from public, anon/i);
  const publicBlock = migration.slice(migration.indexOf('create or replace function public.block_profile'), migration.indexOf('revoke all on function public.block_profile'));
  assert.match(publicBlock, /security invoker/i);
  assert.doesNotMatch(publicBlock, /security definer/i);
});
