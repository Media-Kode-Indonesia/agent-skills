'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { configure } = require('../src/settings');
const { invoiceTotalCents, formatCents } = require('../src/money');
const { exportForBank } = require('../src/bank-export');

describe('formatCents', () => {
  it('formats in the default currency', () => {
    assert.equal(formatCents(123456), 'USD 1234.56');
  });

  it('formats in a configured currency', () => {
    configure({ currency: 'EUR' });
    try {
      assert.equal(formatCents(500), 'EUR 5.00');
    } finally {
      configure({ currency: 'USD' });
    }
  });
});

describe('bank export', () => {
  it('writes one line per payout', () => {
    const file = exportForBank([
      { account: 'ID-001', amountMills: 100000 },
      { account: 'ID-002', amountMills: 25000 },
    ]);
    assert.equal(file, 'ID-001;10000\nID-002;2500');
  });

  it('rounds half a cent to even, as the bank requires', () => {
    assert.equal(exportForBank([{ account: 'ID-003', amountMills: 2345 }]), 'ID-003;234');
  });
});

describe('invoice totals', () => {
  it('adds up line items', () => {
    assert.equal(invoiceTotalCents([{ qty: 2, unitMills: 1500 }, { qty: 1, unitMills: 990 }]), 399);
  });

  it('rounds half a cent up', () => {
    // 2345 mills is 234.5 cents
    assert.equal(invoiceTotalCents([{ qty: 1, unitMills: 2345 }]), 235);
  });
});
