import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isStale } from './staleness.js';
import { USER_STALE_AFTER_MS } from '@planning-poker/shared-types';

test('a user seen just now is not stale', () => {
  const now = 1_000_000;
  assert.equal(isStale(now, now), false);
});

test('a user seen just under the window is not stale', () => {
  const now = 1_000_000;
  assert.equal(isStale(now - (USER_STALE_AFTER_MS - 1), now), false);
});

test('a user seen just over the window is stale', () => {
  const now = 1_000_000;
  assert.equal(isStale(now - (USER_STALE_AFTER_MS + 1), now), true);
});
