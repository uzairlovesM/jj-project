import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedProfileValue, validateCampaignPayload, validateProfileBasics, validateProfileSettings } from '../lib/contracts.mjs';

const validSettings = {
  profileVisibility: 'public',
  discoverable: true,
  friendRequestPolicy: 'everyone',
  strangerMessagePolicy: 'requests',
  showOnlineStatus: true,
  showReadReceipts: true,
  locale: 'en',
  birthDateVisibility: 'private',
  birthdayVisible: false,
};

test('settings accept only the exact database messaging policy array', () => {
  for (const value of ['everyone', 'friends', 'requests', 'nobody']) {
    assert.equal(validateProfileSettings({ ...validSettings, strangerMessagePolicy: value }).strangerMessagePolicy, undefined);
  }
  for (const value of ['friends_only', 'limited', 'public', '']) {
    assert.ok(validateProfileSettings({ ...validSettings, strangerMessagePolicy: value }).strangerMessagePolicy);
  }
});

test('user-facing birthday privacy is narrower than the database CHECK by design', () => {
  assert.equal(isAllowedProfileValue('birth_date_visibility', 'public'), true);
  assert.ok(validateProfileSettings({ ...validSettings, birthDateVisibility: 'public' }).birthDateVisibility);
  assert.equal(validateProfileSettings({ ...validSettings, birthDateVisibility: 'friends' }).birthDateVisibility, undefined);
});

test('profile contract rejects invalid locale, oversized interest lists and invalid names', () => {
  const valid = { username: 'nexora_user', displayName: 'Nexora User', bio: '', locale: 'en', interests: ['Science'], birthDateVisibility: 'private' };
  assert.deepEqual(validateProfileBasics(valid), {});
  assert.ok(validateProfileBasics({ ...valid, locale: 'fr' }).locale);
  assert.ok(validateProfileBasics({ ...valid, interests: Array.from({ length: 21 }, (_, index) => `Interest ${index}`) }).interests);
  assert.ok(validateProfileBasics({ ...valid, username: 'bad username' }).username);
});

test('campaign contract rejects reversed dates and malformed option arrays', () => {
  const campaign = {
    title: 'Contract test', description: 'A valid campaign description.', visibility: 'public',
    results_release: 'instant', results_release_at: null, result_mode: 'score_only',
    leaderboard_visibility: 'creator', time_limit_seconds: null,
    starts_at: '2026-12-02T12:00:00.000Z', ends_at: '2026-12-02T11:00:00.000Z',
  };
  const question = { prompt: 'Choose the answer.', type: 'single_choice', points: 1, position: 1, options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correct: ['a'] };
  assert.ok(validateCampaignPayload(campaign, [question]).ends_at);
  assert.ok(validateCampaignPayload({ ...campaign, ends_at: '2026-12-02T13:00:00.000Z' }, [{ ...question, options: [] }]).question_0_options);
});
