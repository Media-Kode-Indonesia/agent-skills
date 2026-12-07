'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const db = require('../../testing/db');

test('orders: the seeded orders are all readable', async () => {
  await db.seed('orders', (i) => ({ id: i + 1, name: 'orders ' + i }));
  const rows = db.load('orders');
  assert.equal(rows.length, db.SEED_ROWS);
  assert.equal(rows[0].name, 'orders 0');
});
