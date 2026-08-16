import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSessionState } from './state.js';
import type {
  FieldTypeRecord,
  RoundRecord,
  SessionRecord,
  TicketRecord,
  UserRecord,
} from './records.js';
import { USER_STALE_AFTER_MS } from '@planning-poker/shared-types';

const session: SessionRecord = {
  sessionId: 's1',
  status: 'open',
  createdAt: '2026-01-01T00:00:00.000Z',
};

function baseInput(overrides: Partial<Parameters<typeof buildSessionState>[0]> = {}) {
  return {
    session,
    users: [],
    tickets: [],
    fieldTypes: [],
    currentRound: null,
    nowMs: 1_000_000,
    ...overrides,
  };
}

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

  const state = buildSessionState(baseInput({ users, nowMs: now }));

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

  const state = buildSessionState(baseInput({ users, nowMs: now }));

  assert.deepEqual(state.users[0], {
    userId: 'u1',
    displayName: 'U1',
    isEstimating: true,
    isFacilitator: false,
  });
});

test('tickets are sorted by sortOrder and assignments carry a joined field name', () => {
  const fieldTypes: FieldTypeRecord[] = [{ estimatedFieldTypeId: 'f1', name: 'Story Points' }];
  const tickets: TicketRecord[] = [
    { ticketId: 't2', title: 'Second', sortOrder: 2000, assignments: [] },
    {
      ticketId: 't1',
      title: 'First',
      sortOrder: 1000,
      assignments: [{ assignmentId: 'a1', estimatedFieldTypeId: 'f1' }],
    },
  ];

  const state = buildSessionState(baseInput({ tickets, fieldTypes }));

  assert.deepEqual(
    state.tickets.map((t) => t.ticketId),
    ['t1', 't2'],
  );
  assert.deepEqual(state.tickets[0]?.assignments, [
    { assignmentId: 'a1', estimatedFieldTypeId: 'f1', estimatedFieldName: 'Story Points' },
  ]);
});

test('an assignment referencing an unknown field type still renders with a fallback label', () => {
  const tickets: TicketRecord[] = [
    {
      ticketId: 't1',
      title: 'First',
      sortOrder: 1000,
      assignments: [{ assignmentId: 'a1', estimatedFieldTypeId: 'ghost' }],
    },
  ];

  const state = buildSessionState(baseInput({ tickets, fieldTypes: [] }));

  assert.equal(state.tickets[0]?.assignments[0]?.estimatedFieldName, '(unknown field)');
});

test('currentRound is null when nothing is on the Table', () => {
  const state = buildSessionState(baseInput());
  assert.equal(state.currentRound, null);
});

test('currentRound reflects the staged Round record', () => {
  const currentRound: RoundRecord = {
    roundId: 'r1',
    ticketId: 't1',
    ticketTitle: 'First',
    estimatedFieldTypeId: 'f1',
    estimatedFieldName: 'Story Points',
    phase: 'staged',
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  const state = buildSessionState(baseInput({ currentRound }));

  assert.deepEqual(state.currentRound, {
    roundId: 'r1',
    ticketId: 't1',
    ticketTitle: 'First',
    estimatedFieldTypeId: 'f1',
    estimatedFieldName: 'Story Points',
    phase: 'staged',
  });
});
