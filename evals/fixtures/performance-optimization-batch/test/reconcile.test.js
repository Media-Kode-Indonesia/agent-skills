'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { reconcile } = require('../src/reconcile');

const invoices = [
  { id: 'INV-1', customer: 'Bintang Retail', amountCents: 10000 },
  { id: 'INV-2', customer: 'Acme Logistics', amountCents: 5000 },
  { id: 'INV-3', customer: 'Acme Logistics', amountCents: 2500 },
];

test('marks fully, partly and over-paid invoices', () => {
  const report = reconcile(invoices, [
    { id: 'PAY-1', invoiceId: 'INV-1', amountCents: 10000 },
    { id: 'PAY-2', invoiceId: 'INV-2', amountCents: 2000 },
    { id: 'PAY-3', invoiceId: 'INV-3', amountCents: 2000 },
    { id: 'PAY-4', invoiceId: 'INV-3', amountCents: 1000 },
  ]);
  assert.deepEqual(
    report.rows.map((r) => [r.invoiceId, r.status, r.paidCents]),
    [['INV-2', 'partial', 2000], ['INV-3', 'overpaid', 3000], ['INV-1', 'paid', 10000]],
  );
});

test('lists unpaid invoices and payments that match no invoice', () => {
  const report = reconcile(invoices, [{ id: 'PAY-9', invoiceId: 'INV-404', amountCents: 700 }]);
  assert.deepEqual(report.unmatched, ['PAY-9']);
  assert.deepEqual(report.rows.map((r) => r.status), ['unpaid', 'unpaid', 'unpaid']);
  assert.deepEqual(report.totals, { dueCents: 17500, paidCents: 0 });
});
