'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createServer } = require('../src/server');

async function withServer(fn) {
  const server = createServer().listen(0);
  await new Promise((r) => server.once('listening', r));
  try { await fn(`http://127.0.0.1:${server.address().port}`); } finally { server.close(); }
}

test('lists only the caller\'s tasks', () => withServer(async (base) => {
  const res = await fetch(`${base}/api/tasks`, { headers: { 'x-user-id': 'u1' } });
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).map((t) => t.id), ['t1']);
}));

test('requires a user', () => withServer(async (base) => {
  const res = await fetch(`${base}/api/tasks`);
  assert.equal(res.status, 401);
}));
