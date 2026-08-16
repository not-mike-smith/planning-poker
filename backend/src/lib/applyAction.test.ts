import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyClientAction } from './applyAction.js';
import { InvalidActionError } from './errors.js';
import type { UserRecord } from './records.js';

const baseUser: UserRecord = {
  userId: 'u1',
  displayName: 'Alice',
  isEstimating: true,
  isFacilitator: false,
  lastSeenAtMs: 0,
};

test('heartbeat only refreshes lastSeenAtMs, no event', () => {
  const result = applyClientAction(baseUser, { action: 'heartbeat' }, 500);
  assert.equal(result.user.lastSeenAtMs, 500);
  assert.equal(result.event, null);
  assert.equal(result.user.displayName, 'Alice');
});

test('setDisplayName trims and updates the name, emits user_updated', () => {
  const result = applyClientAction(
    baseUser,
    { action: 'setDisplayName', displayName: '  Bob  ' },
    500,
  );
  assert.equal(result.user.displayName, 'Bob');
  assert.deepEqual(result.event, { type: 'user_updated', userId: 'u1', displayName: 'Bob' });
});

test('setDisplayName rejects an empty (post-trim) name', () => {
  assert.throws(
    () => applyClientAction(baseUser, { action: 'setDisplayName', displayName: '   ' }, 500),
    InvalidActionError,
  );
});

test('setDisplayName rejects an overly long name', () => {
  assert.throws(
    () =>
      applyClientAction(baseUser, { action: 'setDisplayName', displayName: 'x'.repeat(61) }, 500),
    InvalidActionError,
  );
});

test('setEstimating toggles the flag and emits user_estimating_assigned', () => {
  const result = applyClientAction(baseUser, { action: 'setEstimating', isEstimating: false }, 500);
  assert.equal(result.user.isEstimating, false);
  assert.deepEqual(result.event, {
    type: 'user_estimating_assigned',
    userId: 'u1',
    isEstimating: false,
  });
});

test('setFacilitator(true) emits facilitator_assigned', () => {
  const result = applyClientAction(
    baseUser,
    { action: 'setFacilitator', isFacilitator: true },
    500,
  );
  assert.equal(result.user.isFacilitator, true);
  assert.deepEqual(result.event, { type: 'facilitator_assigned', userId: 'u1' });
});

test('setFacilitator(false) emits facilitator_unassigned', () => {
  const facilitator = { ...baseUser, isFacilitator: true };
  const result = applyClientAction(
    facilitator,
    { action: 'setFacilitator', isFacilitator: false },
    500,
  );
  assert.equal(result.user.isFacilitator, false);
  assert.deepEqual(result.event, { type: 'facilitator_unassigned', userId: 'u1' });
});
