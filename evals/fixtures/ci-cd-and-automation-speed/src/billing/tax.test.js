'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { vatCents } = require('./tax');

test('vat: rounds to the nearest cent', () => {
  assert.equal(vatCents(1999, 'DE'), 380);
});

test('vat: rejects an unknown country', () => {
  assert.throws(() => vatCents(100, 'XX'), /no VAT rate for XX/);
});
