import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseClientAction } from './parseAction.js';
import { InvalidActionError } from './errors.js';

test('parses heartbeat and leave with no extra fields', () => {
  assert.deepEqual(parseClientAction({ action: 'heartbeat' }), { action: 'heartbeat' });
  assert.deepEqual(parseClientAction({ action: 'leave' }), { action: 'leave' });
});

test('parses setDisplayName with a valid string', () => {
  assert.deepEqual(parseClientAction({ action: 'setDisplayName', displayName: 'Alice' }), {
    action: 'setDisplayName',
    displayName: 'Alice',
  });
});

test('rejects setDisplayName with a non-string payload', () => {
  assert.throws(
    () => parseClientAction({ action: 'setDisplayName', displayName: 123 }),
    InvalidActionError,
  );
});

test('rejects setEstimating with a non-boolean payload', () => {
  assert.throws(
    () => parseClientAction({ action: 'setEstimating', isEstimating: 'yes' }),
    InvalidActionError,
  );
});

test('parses the Phase 3 no-payload actions', () => {
  for (const action of [
    'activateRound',
    'closeRound',
    'unpostCard',
    'requestRepoint',
    'withdrawRepointRequest',
  ] as const) {
    assert.deepEqual(parseClientAction({ action }), { action });
  }
});

test('parses postCard with a cardId', () => {
  assert.deepEqual(parseClientAction({ action: 'postCard', cardId: 'c1' }), {
    action: 'postCard',
    cardId: 'c1',
  });
});

test('rejects postCard with a non-string cardId', () => {
  assert.throws(() => parseClientAction({ action: 'postCard', cardId: 42 }), InvalidActionError);
});

test('rejects unknown actions', () => {
  assert.throws(() => parseClientAction({ action: 'doSomethingElse' }), InvalidActionError);
});

test('rejects non-object input', () => {
  assert.throws(() => parseClientAction('not an object'), InvalidActionError);
  assert.throws(() => parseClientAction(null), InvalidActionError);
  assert.throws(() => parseClientAction(42), InvalidActionError);
});
