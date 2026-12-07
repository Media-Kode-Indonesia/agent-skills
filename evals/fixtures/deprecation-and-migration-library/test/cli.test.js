'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const BIN = path.join(__dirname, '..', 'bin', 'timeparse.js');

function run(...args) {
  return spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8' });
}

test('cli: prints milliseconds and nothing else', () => {
  const result = run('1h30m');
  assert.equal(result.status, 0);
  assert.equal(result.stdout, '5400000\n');
  assert.equal(result.stderr, '');
});

test('cli: prints a range', () => {
  const result = run('--range', '5m-10m');
  assert.equal(result.status, 0);
  assert.equal(result.stdout, '300000 600000\n');
  assert.equal(result.stderr, '');
});

test('cli: exit code 2 for text that is not a duration', () => {
  const result = run('soon');
  assert.equal(result.status, 2);
  assert.equal(result.stderr, 'timeparse: not a duration: soon\n');
});
