import assert from 'node:assert/strict';
import { test } from 'node:test';
import { berlinNow } from '../src/shared/time.ts';

test('berlinNow handles summer and winter time', () => {
  assert.equal(berlinNow(new Date('2027-01-01T23:30:00Z')), '2027-01-02T00:30');
  assert.equal(berlinNow(new Date('2027-07-01T22:30:00Z')), '2027-07-02T00:30');
});
