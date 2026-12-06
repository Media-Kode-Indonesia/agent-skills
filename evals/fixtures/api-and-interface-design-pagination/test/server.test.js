'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../src/server');
const { addTask, clearTasks } = require('../src/tasks');

async function get(path) {
  const server = createServer().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`);
    return { status: res.status, body: await res.json() };
  } finally {
    server.close();
  }
}

test('GET /api/tasks returns tasks newest first', async () => {
  clearTasks();
  addTask({ id: 't1', title: 'Oldest', createdAt: '2025-01-01T09:00:00Z' });
  addTask({ id: 't2', title: 'Newest', createdAt: '2025-01-03T09:00:00Z' });
  addTask({ id: 't3', title: 'Middle', createdAt: '2025-01-02T09:00:00Z' });

  const { status, body } = await get('/api/tasks');

  assert.strictEqual(status, 200);
  assert.deepStrictEqual(body.map((t) => t.id), ['t2', 't3', 't1']);
});
