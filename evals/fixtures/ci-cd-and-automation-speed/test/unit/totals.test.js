'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { orderTotal, overdue } = require('../../src/orders/totals');

test('totals: sums price times quantity', () => {
  assert.equal(orderTotal([{ priceCents: 250, qty: 2 }, { priceCents: 100, qty: 1 }]), 600);
});

test('totals: overdue keeps unpaid invoices past their due date', () => {
  const invoices = [
    { id: 1, paid: false, dueDate: '2026-11-01' },
    { id: 2, paid: true, dueDate: '2026-11-01' },
    { id: 3, paid: false, dueDate: '2026-12-31' },
  ];
  assert.deepEqual(overdue(invoices, '2026-12-01').map((i) => i.id), [1]);
});
