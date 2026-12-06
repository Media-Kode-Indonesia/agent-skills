'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { listTasks } = require('../src/tasks');

test('lists the newest task first', () => {
  const tasks = listTasks([
    { id: 't1', title: 'Send invoice', createdAt: '03/01/2025' },
    { id: 't2', title: 'Book venue', createdAt: '25/01/2025' },
    { id: 't3', title: 'Order supplies', createdAt: '15/12/2024' },
  ]);
  assert.equal(tasks[0].id, 't2');
});
