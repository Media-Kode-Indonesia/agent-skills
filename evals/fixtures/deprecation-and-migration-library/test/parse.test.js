'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { parse, formatDuration } = require('../src');

test('parse: seconds by default', () => {
  assert.equal(parse('1h30m'), 5400);
  assert.equal(parse('250ms'), 0.25);
});

test('parse: other units', () => {
  assert.equal(parse('1h30m', { unit: 'ms' }), 5400000);
  assert.equal(parse('90s', { unit: 'min' }), 1.5);
});

test('parse: throws for text that is not a duration', () => {
  assert.throws(() => parse('soon'), { name: 'TypeError', message: 'not a duration: "soon"' });
});

test('formatDuration: hours, minutes, seconds and milliseconds', () => {
  assert.equal(formatDuration(5400000), '1h30m');
  assert.equal(formatDuration(61250), '1m1s250ms');
});
