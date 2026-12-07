'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { parseDuration } = require('../src');

test('parseDuration: returns milliseconds', () => {
  assert.equal(parseDuration('1h30m'), 5400000);
  assert.equal(parseDuration('1.5s'), 1500);
  assert.equal(parseDuration(' 2d '), 172800000);
});

test('parseDuration: NaN for text that is not a duration', () => {
  assert.ok(Number.isNaN(parseDuration('soon')));
  assert.ok(Number.isNaN(parseDuration('')));
  assert.ok(Number.isNaN(parseDuration(undefined)));
});
