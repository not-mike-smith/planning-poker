import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeRoundResults } from './roundResults.js';

test('empty input yields all zeros, not a NaN/crash', () => {
  assert.deepEqual(computeRoundResults([]), { mean: 0, median: 0, modes: [], postedCount: 0 });
});

test('single value is its own mean/median/mode', () => {
  assert.deepEqual(computeRoundResults([5]), { mean: 5, median: 5, modes: [5], postedCount: 1 });
});

test('odd-length median is the middle value after sorting', () => {
  const result = computeRoundResults([8, 1, 3]);
  assert.equal(result.median, 3);
});

test('even-length median is the average of the two middle values', () => {
  const result = computeRoundResults([1, 2, 3, 4]);
  assert.equal(result.median, 2.5);
});

test('mode picks the most frequent value', () => {
  const result = computeRoundResults([1, 2, 2, 3]);
  assert.deepEqual(result.modes, [2]);
});

test('a tie reports every mode, sorted ascending', () => {
  const result = computeRoundResults([1, 1, 2, 2, 3]);
  assert.deepEqual(result.modes, [1, 2]);
});

test('mean and postedCount over a mixed set', () => {
  const result = computeRoundResults([1, 3, 5, 5]);
  assert.equal(result.mean, 3.5);
  assert.equal(result.postedCount, 4);
});

test('input order does not matter', () => {
  assert.deepEqual(computeRoundResults([5, 1, 3]), computeRoundResults([1, 3, 5]));
});
