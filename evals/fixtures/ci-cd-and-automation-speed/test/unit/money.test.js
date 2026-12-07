'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { formatCents } = require('../../src/money');

test('money: formats cents', () => {
  assert.equal(formatCents(123456), '1234.56');
  assert.equal(formatCents(-5), '-0.05');
});
