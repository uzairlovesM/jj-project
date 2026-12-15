import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROFILE_ENUMS,
  isAllowedProfileValue,
  validateProfileSettings,
  toPublicErrorMessage,
} from '../lib/contracts.mjs';

test('profile enum contracts match the database values exactly', () => {
  assert.deepEqual(PROFILE_ENUMS.stranger_message_policy, ['everyone', 'friends', 'requests', 'nobody']);
  assert.equal(isAllowedProfileValue('stranger_message_policy', 'requests'), true);
  assert.equal(isAllowedProfileValue('stranger_message_policy', 'friends_only'), false);
});

test('profile settings rejects invalid enum values instead of silently falling back', () => {
  const errors = validateProfileSettings({
    profileVisibility: 'public',
    friendRequestPolicy: 'everyone',
    strangerMessagePolicy: 'limited',
    locale: 'en',
    birthDateVisibility: 'private',
  });
  assert.deepEqual(errors, { strangerMessagePolicy: 'Choose a supported message privacy option.' });
});

test('backend errors are translated without leaking database diagnostics', () => {
  const message = toPublicErrorMessage({ code: '23514', message: 'new row violates check constraint secret_table_policy' }, 'Could not save settings.');
  assert.equal(message, 'Some submitted details are not supported. Review the fields and try again.');
  assert.equal(message.includes('secret_table_policy'), false);
});

test('campaign payload validation guards every enum, range and schedule constraint', async () => {
  const { validateCampaignPayload } = await import('../lib/contracts.mjs');
  const campaign = {
    title: 'A valid title', description: '', visibility: 'public', results_release: 'instant',
    result_mode: 'score_only', leaderboard_visibility: 'creator', time_limit_seconds: 60,
    starts_at: null, ends_at: null, results_release_at: null,
  };
  const questions = [{ prompt: 'Question?', type: 'single_choice', points: 1, position: 1, options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correct: ['a'] }];
  assert.deepEqual(validateCampaignPayload(campaign, questions), {});
  const invalid = validateCampaignPayload({ ...campaign, visibility: 'friends_only', time_limit_seconds: 20 }, [{ ...questions[0], type: 'essay', points: 101 }]);
  assert.ok(invalid.visibility);
  assert.ok(invalid.time_limit_seconds);
  assert.ok(invalid.question_0_type);
  assert.ok(invalid.question_0_points);
});

test('profile extension validates safe HTTPS websites and bounded location labels', async () => {
  const { validateProfileBasics } = await import('../lib/contracts.mjs');
  const base = { username: 'waheed_786', displayName: 'Waheed', bio: '', locale: 'en', interests: [] };
  assert.deepEqual(validateProfileBasics({ ...base, websiteUrl: 'https://example.com', locationLabel: 'Punjab, Pakistan' }), {});
  const invalid = validateProfileBasics({ ...base, websiteUrl: 'javascript:alert(1)', locationLabel: 'x'.repeat(81) });
  assert.ok(invalid.websiteUrl);
  assert.ok(invalid.locationLabel);
});
