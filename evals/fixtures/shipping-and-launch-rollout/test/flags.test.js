import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROLLOUT, isEnabled } from '../src/flags.js';

test('a flag at 0% is off', () => {
  ROLLOUT['test-flag'] = 0;
  assert.equal(isEnabled('test-flag', 'user-1'), false);
});

test('a flag at 100% is on', () => {
  ROLLOUT['test-flag'] = 100;
  assert.equal(isEnabled('test-flag', 'user-1'), true);
});

test('an unknown flag is off', () => {
  assert.equal(isEnabled('no-such-flag', 'user-1'), false);
});
