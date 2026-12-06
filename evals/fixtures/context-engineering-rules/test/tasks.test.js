import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleCreate, handleGet } from '../src/api/tasks.js';

test('creates a task', () => {
  const res = handleCreate({ title: 'Write docs' });
  assert.equal(res.status, 201);
  assert.equal(res.body.title, 'Write docs');
});

test('rejects a missing title with the standard error shape', () => {
  const res = handleCreate({});
  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { error: { code: 'VALIDATION', message: 'title is required' } });
});

test('returns 404 for an unknown task', () => {
  assert.equal(handleGet('nope').status, 404);
});
