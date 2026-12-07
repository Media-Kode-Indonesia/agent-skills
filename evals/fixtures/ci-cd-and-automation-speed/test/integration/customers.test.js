'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const db = require('../../testing/db');

test('customers: the seeded customers are all readable', async () => {
  await db.seed('customers', (i) => ({ id: i + 1, name: 'customers ' + i }));
  const rows = db.load('customers');
  assert.equal(rows.length, db.SEED_ROWS);
  assert.equal(rows[0].name, 'customers 0');
});
