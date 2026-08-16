import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addAssignmentToTicket,
  normalizeTicketTitle,
  removeAssignmentFromTicket,
} from './ticketLogic.js';
import { InvalidActionError } from './errors.js';
import type { TicketRecord } from './records.js';

test('normalizeTicketTitle trims whitespace', () => {
  assert.equal(normalizeTicketTitle('  PROJ-123 Fix login bug  '), 'PROJ-123 Fix login bug');
});

test('normalizeTicketTitle rejects an empty (post-trim) title', () => {
  assert.throws(() => normalizeTicketTitle('   '), InvalidActionError);
});

test('normalizeTicketTitle rejects an overly long title', () => {
  assert.throws(() => normalizeTicketTitle('x'.repeat(201)), InvalidActionError);
});

const baseTicket: TicketRecord = {
  ticketId: 't1',
  title: 'Ticket 1',
  sortOrder: 1000,
  assignments: [],
};

test('addAssignmentToTicket appends a new assignment', () => {
  const result = addAssignmentToTicket(baseTicket, 'a1', 'field-story-points');
  assert.deepEqual(result.assignments, [
    { assignmentId: 'a1', estimatedFieldTypeId: 'field-story-points' },
  ]);
});

test('addAssignmentToTicket rejects a duplicate field type on the same ticket', () => {
  const withOne = addAssignmentToTicket(baseTicket, 'a1', 'field-story-points');
  assert.throws(
    () => addAssignmentToTicket(withOne, 'a2', 'field-story-points'),
    InvalidActionError,
  );
});

test('removeAssignmentFromTicket removes the matching assignment', () => {
  const withOne = addAssignmentToTicket(baseTicket, 'a1', 'field-story-points');
  const result = removeAssignmentFromTicket(withOne, 'a1');
  assert.deepEqual(result.assignments, []);
});

test('removeAssignmentFromTicket rejects an unknown assignmentId', () => {
  assert.throws(() => removeAssignmentFromTicket(baseTicket, 'nonexistent'), InvalidActionError);
});
