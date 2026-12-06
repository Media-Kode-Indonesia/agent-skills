import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db.js';
import { handlePaymentSucceeded } from '../src/webhooks.js';

const event = { id: 'evt_1', type: 'payment.succeeded', data: { accountId: 'acct_1', amount: 500 } };

test('credits the account', async () => {
  const db = createDb();
  await handlePaymentSucceeded(db, event);
  assert.equal(await db.balance('acct_1'), 500);
});

test('ignores a duplicate delivery', async () => {
  const db = createDb();
  await handlePaymentSucceeded(db, event);
  const second = await handlePaymentSucceeded(db, event);
  assert.equal(second.duplicate, true);
  assert.equal(await db.balance('acct_1'), 500);
});
