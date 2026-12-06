'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { listUsers, renderUsers } = require('../src/admin/users');

function fakeDb() {
  const calls = [];
  return { calls, query: async (sql, params) => { calls.push({ sql, params }); return { rows: [] }; } };
}

test('search lowercases and trims the email', async () => {
  const db = fakeDb();
  await listUsers(db, { q: '  Sam@Example.com ' });
  assert.equal(db.calls[0].params[0], 'sam@example.com');
});

test('an empty result renders a message', () => {
  assert.match(renderUsers([], {}), /No users found/);
});
