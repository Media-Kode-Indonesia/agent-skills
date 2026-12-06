'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { loadConfig } = require('../src/config');

test('defaults port and log level', () => {
  assert.deepEqual(loadConfig({ DATABASE_URL: 'postgres://localhost/tasks' }), { databaseUrl: 'postgres://localhost/tasks', port: 3000, logLevel: 'info' });
});

test('requires DATABASE_URL', () => {
  assert.throws(() => loadConfig({}), /DATABASE_URL is required/);
});
