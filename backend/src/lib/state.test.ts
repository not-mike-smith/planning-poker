import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSessionState } from './state.js';
import type { SessionRecord, UserRecord } from './records.js';
import { USER_STALE_AFTER_MS } from '@planning-poker/shared-types';

const session: SessionRecord = {
  sessionId: 's1',
  status: 'open',
  createdAt: '2026-01-01T00:00:00.000Z',
};

test('includes fresh users and excludes stale ones', () => {
  const now = 1_000_000;
  const users: UserRecord[] = [
    {
      userId: 'fresh',
      displayName: 'Fresh',
      isEstimating: true,
      isFacilitator: false,
      lastSeenAtMs: now,
    },
    {
      userId: 'stale',
      displayName: 'Stale',
      isEstimating: true,
      isFacilitator: false,
      lastSeenAtMs: now - USER_STALE_AFTER_MS - 1,
    },
  ];

  const state = buildSessionState(session, users, now);

  assert.deepEqual(
    state.users.map((u) => u.userId),
    ['fresh'],
  );
});

test('does not leak internal lastSeenAtMs onto the DTO', () => {
  const now = 1_000_000;
  const users: UserRecord[] = [
    {
      userId: 'u1',
      displayName: 'U1',
      isEstimating: true,
      isFacilitator: false,
      lastSeenAtMs: now,
    },
  ];

  const state = buildSessionState(session, users, now);

  assert.deepEqual(state.users[0], {
    userId: 'u1',
    displayName: 'U1',
    isEstimating: true,
    isFacilitator: false,
  });
});
