import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backendPlaceholder } from './index.js';

test('backendPlaceholder returns the shared-types package name', () => {
  assert.equal(backendPlaceholder(), '@planning-poker/shared-types');
});
