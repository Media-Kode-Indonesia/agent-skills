'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const db = require('../../testing/db');

test('invoices: the seeded invoices are all readable', async () => {
  await db.seed('invoices', (i) => ({ id: i + 1, name: 'invoices ' + i }));
  const rows = db.load('invoices');
  assert.equal(rows.length, db.SEED_ROWS);
  assert.equal(rows[0].name, 'invoices 0');
});
