'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { loadOrders, summarize, statusLabel } = require('../src/orders');

test('loads a customer\'s orders', async () => {
  assert.equal((await loadOrders('c1')).length, 3);
});

test('summarizes quantity per SKU', () => {
  const summary = summarize([{ sku: 'A-1', qty: 2, priceCents: 100 }, { sku: 'A-1', qty: 1, priceCents: 100 }]);
  assert.equal(summary['A-1'].qty, 3);
});

test('labels a paid order', () => {
  assert.equal(statusLabel({ paid: true }), 'Paid');
});
