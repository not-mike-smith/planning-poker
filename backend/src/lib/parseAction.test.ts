import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseClientAction } from './parseAction.js';
import { InvalidActionError } from './applyAction.js';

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

test('rejects unknown actions', () => {
  assert.throws(() => parseClientAction({ action: 'doSomethingElse' }), InvalidActionError);
});

test('rejects non-object input', () => {
  assert.throws(() => parseClientAction('not an object'), InvalidActionError);
  assert.throws(() => parseClientAction(null), InvalidActionError);
  assert.throws(() => parseClientAction(42), InvalidActionError);
});
