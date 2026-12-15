import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeSubmission, canJoinCampaign } from '../lib/domain.mjs';

test('grades single-choice answers without exposing the answer key', () => {
  const result = gradeSubmission([
    { id: 'q1', type: 'single_choice', points: 2, correct: ['b'] },
    { id: 'q2', type: 'true_false', points: 1, correct: ['true'] },
  ], { q1: ['b'], q2: ['false'] });
  assert.deepEqual(result, { score: 2, maxScore: 3, correctCount: 1, questionCount: 2 });
  assert.equal(Object.hasOwn(result, 'answers'), false);
  assert.equal(Object.hasOwn(result, 'correct'), false);
});

test('grades multi-select answers independent of selection order and rejects partial matches', () => {
  const questions = [
    { id: 'q1', type: 'multiple_select', points: 4, correct: ['a', 'c'] },
  ];
  assert.equal(gradeSubmission(questions, { q1: ['c', 'a'] }).score, 4);
  assert.equal(gradeSubmission(questions, { q1: ['a'] }).score, 0);
});

test('public campaigns are joinable without a code', () => {
  assert.equal(canJoinCampaign({ visibility: 'public' }, { hasValidCode: false, isFriend: false }), true);
});

test('code-only campaigns require a valid code; codes do not grant friend-only access', () => {
  assert.equal(canJoinCampaign({ visibility: 'code_only' }, { hasValidCode: false, isFriend: false }), false);
  assert.equal(canJoinCampaign({ visibility: 'code_only' }, { hasValidCode: true, isFriend: false }), true);
  assert.equal(canJoinCampaign({ visibility: 'friends' }, { hasValidCode: true, isFriend: false }), false);
  assert.equal(canJoinCampaign({ visibility: 'friends' }, { hasValidCode: false, isFriend: true }), true);
});
