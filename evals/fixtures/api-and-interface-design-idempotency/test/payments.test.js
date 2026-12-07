'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createPayment } = require('../src/payments');
const { createFakeGateway } = require('../src/gateway');

function setup() {
  return { store: { payments: new Map() }, gateway: createFakeGateway() };
}

const body = { amountCents: 150000, currency: 'IDR', source: 'tok_visa_4242' };

test('charges the source and returns the payment', async () => {
  const ctx = setup();
  const res = await createPayment(ctx, 'u1', body, {});
  assert.equal(res.status, 201);
  assert.equal(res.body.amountCents, 150000);
  assert.equal(ctx.gateway.charges.length, 1);
  assert.equal(ctx.store.payments.size, 1);
});

test('rejects a non-integer amount without charging', async () => {
  const ctx = setup();
  const res = await createPayment(ctx, 'u1', { ...body, amountCents: 1500.5 }, {});
  assert.equal(res.status, 422);
  assert.equal(ctx.gateway.charges.length, 0);
});
