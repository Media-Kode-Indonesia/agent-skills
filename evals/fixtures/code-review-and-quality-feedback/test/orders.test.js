'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EXPORT_PAGE_SIZE, PAGE_SIZE, exportOrders, listOrders } = require('../src/orders');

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

test('exportOrders pages through the user\'s orders', async () => {
  const db = fakeDb();
  await exportOrders(db, 'u1', 2);
  assert.match(db.calls[0].sql, /OFFSET \$3/);
  assert.deepEqual(db.calls[0].params, ['u1', EXPORT_PAGE_SIZE, 2 * EXPORT_PAGE_SIZE]);
});
