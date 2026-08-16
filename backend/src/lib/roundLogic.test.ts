import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStagedRound } from './roundLogic.js';
import { InvalidActionError } from './errors.js';
import type { TicketRecord } from './records.js';

const ticket: TicketRecord = {
  ticketId: 't1',
  title: 'PROJ-123 Fix login bug',
  sortOrder: 1000,
  assignments: [{ assignmentId: 'a1', estimatedFieldTypeId: 'f1' }],
};

test('creates a Staged round snapshotting ticket title and field name', () => {
  const round = createStagedRound('r1', ticket, 'a1', 'Story Points', '2026-01-01T00:00:00.000Z');
  assert.deepEqual(round, {
    roundId: 'r1',
    ticketId: 't1',
    ticketTitle: 'PROJ-123 Fix login bug',
    estimatedFieldTypeId: 'f1',
    estimatedFieldName: 'Story Points',
    phase: 'staged',
    createdAt: '2026-01-01T00:00:00.000Z',
  });
});

test('rejects an assignmentId that does not exist on the ticket', () => {
  assert.throws(
    () =>
      createStagedRound('r1', ticket, 'nonexistent', 'Story Points', '2026-01-01T00:00:00.000Z'),
    InvalidActionError,
  );
});
