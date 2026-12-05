'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { PAGE_SIZE, listOrders } = require('../src/orders');

function fakeDb() {
  const calls = [];
  return {
    calls,
    query: async (sql, params) => {
      calls.push({ sql, params });
      return [];
    },
  };
}

test('listOrders scopes the query to the user and caps the page size', async () => {
  const db = fakeDb();
  await listOrders(db, 'u1');
  assert.match(db.calls[0].sql, /WHERE user_id = \$1/);
  assert.deepEqual(db.calls[0].params, ['u1', PAGE_SIZE]);
});
