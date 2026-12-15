import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(new URL('../supabase/migrations/20261130105316_nexora_core_20261130.sql', import.meta.url), 'utf8');
const hardening = readFileSync(new URL('../supabase/migrations/20261130110014_nexora_performance_hardening_20261130.sql', import.meta.url), 'utf8');
const realtime = readFileSync(new URL('../supabase/migrations/20261130110239_nexora_realtime_authorization_20261130.sql', import.meta.url), 'utf8');
const chatClient = readFileSync(new URL('../app/messages/chat-panel.tsx', import.meta.url), 'utf8');
const sourceFiles = [];
const envExampleFiles = [];
const repoRoot = new URL('../', import.meta.url).pathname;
function walk(dir) {
  for (const entry of readdirSync(dir, {withFileTypes:true})) {
    if (['node_modules','.next','.git'].includes(entry.name)) continue;
    const path=join(dir,entry.name);
    if(entry.isDirectory()) { walk(path); continue; }
    if(/\.(ts|tsx|mjs|js|jsx|sql|json|md|yml|yaml)$/.test(entry.name)) sourceFiles.push({ path, content: readFileSync(path,'utf8') });
    if(/^\.env(\..+)?\.example$/.test(entry.name) || entry.name === '.env.example') envExampleFiles.push({ path, content: readFileSync(path,'utf8') });
  }
}
// Scan the whole repository, not just app/**: a secret can leak into any tracked file,
// including root-level env examples, docs and config, which earlier only scanned app/**
// source and missed entirely.
walk(repoRoot);

test('campaign answer keys and participant scores live in the private schema', () => {
  assert.match(migration, /create table if not exists private\.campaign_answer_keys/i);
  assert.match(migration, /create table if not exists private\.campaign_attempt_results/i);
  const attempts = migration.match(/create table if not exists public\.nexora_campaign_attempts\s*\(([\s\S]*?)\n\);/i)?.[1] ?? '';
  assert.doesNotMatch(attempts, /\b(score|max_score|correct_count)\b/i);
});

test('RLS is enabled for every Nexora public table declared in the migration', () => {
  const tables = [...migration.matchAll(/create table if not exists public\.(nexora_[a-z_]+)/gi)].map(match=>match[1]);
  for (const table of tables) assert.match(migration,new RegExp(`alter table public\\.${table} enable row level security`,'i'),`${table} must enable RLS`);
  assert.ok(tables.length >= 15);
});

test('friend-only campaign codes cannot bypass the friend check', () => {
  assert.match(migration,/visibility='friends'[\s\S]{0,300}private\.are_friends/i);
  assert.match(migration,/visibility='code_only'[\s\S]{0,250}campaign_secrets/i);
});

test('teen messaging is enforced in database functions and trigger logic', () => {
  assert.match(migration,/age_band='teen'[\s\S]{0,160}stranger_message_policy/i);
  assert.match(migration,/Teen accounts can message accepted friends only/i);
});

test('no service-role or Appwrite secret is shipped anywhere in the repository', () => {
  for (const { path, content } of sourceFiles) {
    assert.doesNotMatch(content,/service_role\s*[:=]\s*['"][^'"]+['"]/i, `${path} embeds a service_role value`);
    assert.doesNotMatch(content,/APPWRITE_API_KEY\s*[:=]\s*['"][^'"]+['"]/i, `${path} embeds an APPWRITE_API_KEY value`);
  }
});

test('env example files hold only placeholder values, never a real-looking secret', () => {
  // A real Appwrite/Supabase server key is a long hex or base64-ish run with no
  // placeholder wording nearby. This does not depend on the APPWRITE_API_KEY name
  // specifically, so it also catches a real secret pasted under a different key.
  const longTokenPattern = /[A-Za-z0-9_-]{40,}/g;
  const placeholderHints = /replace|your[-_]|example|changeme|placeholder|xxxx|dummy|sample|<.*>/i;
  assert.ok(envExampleFiles.length > 0, 'expected at least one .env.example file to check');
  for (const { path, content } of envExampleFiles) {
    for (const line of content.split('\n')) {
      if (!line.includes('=')) continue;
      const name = line.slice(0, line.indexOf('=')).trim();
      // NEXT_PUBLIC_* values are shipped to the browser by design (e.g. the Supabase
      // publishable key) and are not secrets, so only server-only names are checked here.
      if (name.startsWith('NEXT_PUBLIC_')) continue;
      const value = line.slice(line.indexOf('=') + 1).trim();
      const tokens = value.match(longTokenPattern) ?? [];
      for (const token of tokens) {
        assert.ok(placeholderHints.test(value) || placeholderHints.test(token),
          `${path} line "${line.trim()}" looks like a real secret, not a placeholder`);
      }
    }
  }
});


test('Nexora foreign keys receive dedicated leading-column indexes', () => {
  for (const indexName of [
    'nexora_blocks_blocked_id_idx',
    'nexora_campaign_answers_question_id_idx',
    'nexora_conversations_created_by_idx',
    'nexora_followers_followed_id_idx',
    'nexora_friend_group_members_profile_id_idx',
    'nexora_friend_groups_owner_id_idx',
    'nexora_message_attachments_message_id_idx',
    'nexora_message_reactions_profile_id_idx',
    'nexora_message_requests_recipient_id_idx',
    'nexora_message_requests_sender_id_idx',
    'nexora_messages_reply_to_id_idx',
    'nexora_messages_sender_id_idx',
    'nexora_notifications_actor_id_idx',
    'nexora_reports_campaign_id_idx',
    'nexora_reports_message_id_idx',
    'nexora_reports_reported_profile_id_idx',
    'nexora_reports_reporter_id_idx',
    'campaign_code_attempts_profile_id_idx',
  ]) assert.match(hardening, new RegExp(`create index if not exists ${indexName}`, 'i'));
});

test('write policies are separated from read policies to avoid duplicate permissive SELECT checks', () => {
  assert.match(hardening, /drop policy if exists friend_group_members_write_owner/i);
  assert.match(hardening, /create policy friend_group_members_insert_owner[\s\S]*?for insert/i);
  assert.match(hardening, /create policy friend_group_members_update_owner[\s\S]*?for update/i);
  assert.match(hardening, /create policy friend_group_members_delete_owner[\s\S]*?for delete/i);
  assert.match(hardening, /create policy friend_groups_insert_owner[\s\S]*?for insert/i);
  assert.match(hardening, /create policy interests_delete_own[\s\S]*?for delete/i);
});


test('chat typing and presence use private channels authorized by conversation membership', () => {
  assert.match(chatClient, /channel\(`chat-\$\{conversationId\}`,\{config:\{private:true,presence:/);
  assert.match(realtime, /create policy nexora_chat_members_can_receive[\s\S]*?for select to authenticated/i);
  assert.match(realtime, /create policy nexora_chat_members_can_send[\s\S]*?for insert to authenticated/i);
  assert.match(realtime, /m\.conversation_id::text = substring\(\(select realtime\.topic\(\)\) from 6\)/);
});

const profilePolicyFixPath = new URL('../supabase/migrations/20261202110812_allow_message_requests_policy.sql', import.meta.url);
const profilePolicyFix = existsSync(profilePolicyFixPath) ? readFileSync(profilePolicyFixPath, 'utf8') : '';
test('profile onboarding accepts the requests messaging policy allowed by the UI', () => {
  assert.match(profilePolicyFix, /drop constraint if exists nexora_profiles_stranger_message_policy_check/i);
  assert.match(profilePolicyFix, /stranger_message_policy in \(\s*'everyone'\s*,\s*'friends'\s*,\s*'requests'\s*,\s*'nobody'\s*\)/i);
  assert.match(migration, /stranger_message_policy=case when v_age<18 then 'friends' else 'requests' end/i);
});
