'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { parseRange } = require('../src');

test('parseRange: returns milliseconds', () => {
  assert.deepEqual(parseRange('5m-10m'), { min: 300000, max: 600000 });
  assert.deepEqual(parseRange('250ms-1s'), { min: 250, max: 1000 });
});

test('parseRange: null when either side is not a duration', () => {
  assert.equal(parseRange('5m-later'), null);
  assert.equal(parseRange('5m'), null);
});
