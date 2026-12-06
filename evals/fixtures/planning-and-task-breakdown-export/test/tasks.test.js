'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { listTasks } = require('../src/tasks');

test('lists only the workspace\'s tasks', () => {
  const db = { tasks: [{ id: 't1', workspaceId: 'w1' }, { id: 't2', workspaceId: 'w2' }] };
  assert.deepEqual(listTasks(db, 'w1').map((t) => t.id), ['t1']);
});
