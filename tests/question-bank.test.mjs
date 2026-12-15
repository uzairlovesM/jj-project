import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as contracts from '../lib/contracts.mjs';

const validSingleChoice = () => ({
  prompt: 'Which planet is known as the Red Planet?',
  type: 'single_choice',
  points: 2,
  category: 'Science',
  options: [{ id: 'mars', text: 'Mars' }, { id: 'venus', text: 'Venus' }],
  correct: ['mars'],
});

test('question bank validator accepts a valid owner-saved single-choice item', () => {
  assert.equal(typeof contracts.validateQuestionBankItem, 'function', 'question-bank contract validator must exist');
  assert.deepEqual(contracts.validateQuestionBankItem(validSingleChoice()), {});
});

test('question bank validator rejects duplicate option identifiers and unmatched correct answers', () => {
  assert.equal(typeof contracts.validateQuestionBankItem, 'function', 'question-bank contract validator must exist');
  const duplicate = validSingleChoice();
  duplicate.options[1].id = 'mars';
  assert.ok(contracts.validateQuestionBankItem(duplicate).options);
  const unmatched = validSingleChoice();
  unmatched.correct = ['jupiter'];
  assert.ok(contracts.validateQuestionBankItem(unmatched).correct);
  const duplicated = validSingleChoice();
  duplicated.type = 'multiple_select';
  duplicated.correct = ['mars', 'mars'];
  assert.ok(contracts.validateQuestionBankItem(duplicated).correct);
});

test('question bank validator enforces single, multiple, true-false and short-text answer rules', () => {
  assert.equal(typeof contracts.validateQuestionBankItem, 'function', 'question-bank contract validator must exist');
  const single = validSingleChoice();
  single.correct = ['mars', 'venus'];
  assert.ok(contracts.validateQuestionBankItem(single).correct);
  const multi = validSingleChoice();
  multi.type = 'multiple_select';
  multi.correct = ['mars', 'venus'];
  assert.deepEqual(contracts.validateQuestionBankItem(multi), {});
  const truth = validSingleChoice();
  truth.type = 'true_false';
  truth.options = [{ id: 'true', text: 'True' }, { id: 'false', text: 'False' }];
  truth.correct = ['true'];
  assert.deepEqual(contracts.validateQuestionBankItem(truth), {});
  const short = validSingleChoice();
  short.type = 'short_text';
  short.options = [];
  short.correct = ['  Saturn  '];
  assert.deepEqual(contracts.validateQuestionBankItem(short), {});
  short.correct = [];
  assert.ok(contracts.validateQuestionBankItem(short).correct);
});

test('question bank database keeps answer keys private and exposes only authenticated RPC wrappers', async () => {
  const migration = await readFile(new URL('../supabase/migrations/20261211090000_nexora_creator_question_bank.sql', import.meta.url), 'utf8');
  assert.match(migration, /create table if not exists public\.nexora_question_bank_items/);
  assert.match(migration, /create table if not exists private\.nexora_question_bank_answer_keys/);
  assert.match(migration, /alter table public\.nexora_question_bank_items enable row level security/i);
  assert.match(migration, /alter table private\.nexora_question_bank_answer_keys enable row level security/i);
  assert.match(migration, /revoke all on public\.nexora_question_bank_items from public, anon, authenticated/i);
  assert.match(migration, /revoke all on private\.nexora_question_bank_answer_keys from public, anon, authenticated/i);
  assert.match(migration, /security definer\s+set search_path = ''/i);
  assert.match(migration, /where item\.owner_id = v_user/);
  assert.match(migration, /Question library limit reached/);
  assert.match(migration, /Accepted answer identifiers must be unique/);
  assert.match(migration, /where id=v_item_id and owner_id=v_user/);
  assert.match(migration, /create or replace function public\.list_question_bank_items[\s\S]*?security invoker/i);
  assert.match(migration, /create or replace function public\.save_question_bank_item[\s\S]*?security invoker/i);
  assert.match(migration, /create or replace function public\.delete_question_bank_item[\s\S]*?security invoker/i);
  assert.doesNotMatch(migration, /grant\s+(?:select|insert|update|delete|all)\s+on\s+(?:public|private)\.nexora_question_bank/i);
});

test('question bank API authenticates every operation and uses private no-store responses', async () => {
  const route = await readFile(new URL('../app/api/question-bank/route.ts', import.meta.url), 'utf8');
  assert.equal((route.match(/supabase\.auth\.getUser\(\)/g) || []).length, 3);
  assert.match(route, /Cache-Control': 'private, no-store, max-age=0'/);
  assert.match(route, /supabase\.rpc\('list_question_bank_items'/);
  assert.match(route, /supabase\.rpc\('save_question_bank_item'/);
  assert.match(route, /supabase\.rpc\('delete_question_bank_item'/);
  assert.doesNotMatch(route, /from\('nexora_question_bank_items'\)/);
  assert.doesNotMatch(route, /error\.message/);
});

test('campaign builder can save, search and reuse questions with fresh option IDs', async () => {
  const builder = await readFile(new URL('../app/campaigns/new/campaign-builder.tsx', import.meta.url), 'utf8');
  const panel = await readFile(new URL('../components/question-bank-panel.tsx', import.meta.url), 'utf8');
  assert.match(builder, /<QuestionBankPanel onAdd=\{addQuestionFromLibrary\}/);
  assert.match(builder, /fetch\('\/api\/question-bank'/);
  assert.match(builder, /const options = item\.options\.map\(option => \(\{ id: makeId\(\), text: option\.text \}\)\)/);
  assert.match(builder, /Save to library/);
  assert.match(builder, /handleBankItemDeleted/);
  assert.match(panel, /cache: 'no-store'/);
  assert.match(panel, /Only you can view these saved questions/);
  assert.doesNotMatch(panel, /<form/);
});

test('database security regression suite includes creator question-bank grants and RLS checks', async () => {
  const sql = await readFile(new URL('../supabase/tests/verify_security.sql', import.meta.url), 'utf8');
  assert.match(sql, /nexora_question_bank_items/);
  assert.match(sql, /nexora_question_bank_answer_keys/);
  assert.match(sql, /Question bank RPC grants are not restricted to authenticated users/);
});

test('question library deletion requires an explicit second confirmation and removes local state only after success', async () => {
  const panel = await readFile(new URL('../components/question-bank-panel.tsx', import.meta.url), 'utf8');
  assert.match(panel, /confirmDeleteId === item\.id/);
  assert.match(panel, /Confirm remove/);
  assert.match(panel, /method: 'DELETE'/);
  assert.match(panel, /setItems\(current => current\.filter\(item => item\.id !== id\)\)/);
  assert.match(panel, /onDelete\(id\)/);
  assert.match(panel, /setError\(caught instanceof Error \? caught\.message/);
});
