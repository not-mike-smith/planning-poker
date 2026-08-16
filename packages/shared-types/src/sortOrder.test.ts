import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeReorderSwap, nextSortOrder } from './sortOrder.js';

test('nextSortOrder starts at the gap size for an empty list', () => {
  assert.equal(nextSortOrder([]), 1000);
});

test('nextSortOrder appends past the current max', () => {
  assert.equal(
    nextSortOrder([
      { id: 'a', sortOrder: 1000 },
      { id: 'b', sortOrder: 2000 },
    ]),
    3000,
  );
});

const three = [
  { id: 'a', sortOrder: 1000 },
  { id: 'b', sortOrder: 2000 },
  { id: 'c', sortOrder: 3000 },
];

test('moving the middle item up swaps it with the first', () => {
  const result = computeReorderSwap(three, 'b', 'up');
  assert.deepEqual(result, {
    targetId: 'b',
    targetNewSortOrder: 1000,
    neighborId: 'a',
    neighborNewSortOrder: 2000,
  });
});

test('moving the middle item down swaps it with the last', () => {
  const result = computeReorderSwap(three, 'b', 'down');
  assert.deepEqual(result, {
    targetId: 'b',
    targetNewSortOrder: 3000,
    neighborId: 'c',
    neighborNewSortOrder: 2000,
  });
});

test('moving the first item up is a no-op (null)', () => {
  assert.equal(computeReorderSwap(three, 'a', 'up'), null);
});

test('moving the last item down is a no-op (null)', () => {
  assert.equal(computeReorderSwap(three, 'c', 'down'), null);
});

test('reordering an unknown id is a no-op (null)', () => {
  assert.equal(computeReorderSwap(three, 'nonexistent', 'up'), null);
});

test('is insensitive to input array order (sorts by sortOrder first)', () => {
  const shuffled = [three[2]!, three[0]!, three[1]!];
  assert.deepEqual(computeReorderSwap(shuffled, 'b', 'up'), computeReorderSwap(three, 'b', 'up'));
});
