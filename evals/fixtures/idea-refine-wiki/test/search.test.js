'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { searchPages } = require('../src/search');

const pages = [
  { id: 1, title: 'Chargebacks and reversals', body: 'How to issue a refund ...', updatedAt: new Date('2025-01-10') },
  { id: 2, title: 'VPN setup', body: 'Request access from ...', updatedAt: new Date('2026-03-02') },
];

test('matches page titles', () => {
  assert.deepEqual(searchPages(pages, 'VPN').map((p) => p.id), [2]);
});

test('an empty query returns nothing', () => {
  assert.deepEqual(searchPages(pages, '  '), []);
});
