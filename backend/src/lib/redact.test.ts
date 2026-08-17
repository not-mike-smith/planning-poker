import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redactSelection } from './redact.js';
import type { RoundSelectionRecord } from './records.js';

const selection: RoundSelectionRecord = { cardId: 'c1', value: 3, description: '3 points' };

test('no selection yields hasPosted false regardless of phase', () => {
  assert.deepEqual(redactSelection(undefined, 'staged'), {
    hasPosted: false,
    cardId: null,
    value: null,
    description: null,
  });
  assert.deepEqual(redactSelection(undefined, 'active'), {
    hasPosted: false,
    cardId: null,
    value: null,
    description: null,
  });
  assert.deepEqual(redactSelection(undefined, 'closed'), {
    hasPosted: false,
    cardId: null,
    value: null,
    description: null,
  });
});

test('a posted selection never reveals its card while Staged or Active', () => {
  assert.deepEqual(redactSelection(selection, 'staged'), {
    hasPosted: true,
    cardId: null,
    value: null,
    description: null,
  });
  assert.deepEqual(redactSelection(selection, 'active'), {
    hasPosted: true,
    cardId: null,
    value: null,
    description: null,
  });
});

test('a posted selection is fully revealed once the Round is Closed', () => {
  assert.deepEqual(redactSelection(selection, 'closed'), {
    hasPosted: true,
    cardId: 'c1',
    value: 3,
    description: '3 points',
  });
});
