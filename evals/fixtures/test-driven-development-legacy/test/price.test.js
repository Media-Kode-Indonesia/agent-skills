'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { formatPrice } = require('../src/price');

test('formats the monthly price per month', () => {
  assert.equal(formatPrice('monthly'), '$12.00/month');
});

test('formats the annual price per year', () => {
  assert.equal(formatPrice('annual'), '$120.00/year');
});

test('rejects an unknown interval', () => {
  assert.throws(() => formatPrice('weekly'), /unknown interval: weekly/);
});
