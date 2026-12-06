import test from 'node:test';
import assert from 'node:assert';
import { toCsvRow } from '../src/csv.js';

test('formats a paid order as a CSV row', () => {
  const row = toCsvRow({ id: 'o-1', customer: 'c-1', totalCents: 129900, paidAt: '2026-11-30T09:12:00Z' });
  assert.strictEqual(row, 'o-1,c-1,1299.00,2026-11-30T09:12:00Z');
});
