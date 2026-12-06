'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { formatDueDate, isOverdue } = require('../src');

test('formats due dates as ISO 8601', () => {
  assert.equal(formatDueDate(new Date(Date.UTC(2025, 0, 31))), '2025-01-31');
});

test('formats dates before 1970', () => {
  assert.equal(formatDueDate(new Date(Date.UTC(1969, 11, 31))), '1969-12-31');
});

test('an open task past its due date is overdue', () => {
  const now = new Date(Date.UTC(2025, 1, 1));
  assert.equal(isOverdue({ done: false, due: new Date(Date.UTC(2025, 0, 31)) }, now), true);
  assert.equal(isOverdue({ done: true, due: new Date(Date.UTC(2025, 0, 31)) }, now), false);
});
