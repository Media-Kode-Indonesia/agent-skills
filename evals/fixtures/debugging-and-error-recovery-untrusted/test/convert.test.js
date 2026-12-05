'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { convert } = require('../src/convert');

test('converts US cents to euro cents', () => {
  assert.equal(convert(1000, 'EUR'), 920);
});
