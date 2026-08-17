import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addRepointRequest, createActiveRound, withdrawRepointRequest } from './roundLogic.js';
import { InvalidActionError } from './errors.js';
import type { RoundCardRecord, RoundRecord, TicketRecord } from './records.js';

const ticket: TicketRecord = {
  ticketId: 't1',
  title: 'PROJ-123 Fix login bug',
  sortOrder: 1000,
  assignments: [{ assignmentId: 'a1', estimatedFieldTypeId: 'f1' }],
};

const cardPool: RoundCardRecord[] = [{ cardId: 'c1', value: 3, description: '3 points' }];

test('creates an Active round snapshotting ticket title, field name, and card pool', () => {
  const round = createActiveRound(
    'r1',
    ticket,
    'a1',
    'Story Points',
    cardPool,
    '2026-01-01T00:00:00.000Z',
  );
  assert.deepEqual(round, {
    roundId: 'r1',
    ticketId: 't1',
    ticketTitle: 'PROJ-123 Fix login bug',
    estimatedFieldTypeId: 'f1',
    estimatedFieldName: 'Story Points',
    phase: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    cardPool,
    selections: {},
    repointRequestedBy: [],
    results: null,
  });
});

test('rejects an assignmentId that does not exist on the ticket', () => {
  assert.throws(
    () =>
      createActiveRound(
        'r1',
        ticket,
        'nonexistent',
        'Story Points',
        cardPool,
        '2026-01-01T00:00:00.000Z',
      ),
    InvalidActionError,
  );
});

function closedRound(overrides: Partial<RoundRecord> = {}): RoundRecord {
  return {
    roundId: 'r1',
    ticketId: 't1',
    ticketTitle: 'First',
    estimatedFieldTypeId: 'f1',
    estimatedFieldName: 'Story Points',
    phase: 'closed',
    createdAt: '2026-01-01T00:00:00.000Z',
    cardPool,
    selections: {},
    repointRequestedBy: [],
    results: { mean: 3, median: 3, modes: [3], postedCount: 1 },
    ...overrides,
  };
}

test('addRepointRequest adds a userId on a Closed round', () => {
  assert.deepEqual(addRepointRequest(closedRound(), 'u1'), ['u1']);
});

test('addRepointRequest rejects a round that is not Closed', () => {
  assert.throws(
    () => addRepointRequest(closedRound({ phase: 'active' }), 'u1'),
    InvalidActionError,
  );
});

test('addRepointRequest rejects a duplicate request', () => {
  assert.throws(
    () => addRepointRequest(closedRound({ repointRequestedBy: ['u1'] }), 'u1'),
    InvalidActionError,
  );
});

test('withdrawRepointRequest removes a userId', () => {
  assert.deepEqual(
    withdrawRepointRequest(closedRound({ repointRequestedBy: ['u1', 'u2'] }), 'u1'),
    ['u2'],
  );
});

test('withdrawRepointRequest rejects when there is nothing to withdraw', () => {
  assert.throws(() => withdrawRepointRequest(closedRound(), 'u1'), InvalidActionError);
});
