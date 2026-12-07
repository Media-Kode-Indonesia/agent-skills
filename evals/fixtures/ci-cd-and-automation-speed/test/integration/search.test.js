'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const db = require('../../testing/db');

test('search: the seeded search are all readable', async () => {
  await db.seed('search', (i) => ({ id: i + 1, name: 'search ' + i }));
  const rows = db.load('search');
  assert.equal(rows.length, db.SEED_ROWS);
  assert.equal(rows[0].name, 'search 0');
});
