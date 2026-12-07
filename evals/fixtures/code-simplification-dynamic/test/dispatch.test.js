'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { dispatch } = require('../src');

function fakeTransport() {
  const sent = [];
  return { sent, send: async (message) => { sent.push(message); } };
}

test('order_shipped: subject, greeting, ship date and tracking link', async () => {
  const transport = fakeTransport();
  await dispatch({
    type: 'order_shipped',
    customer: { email: 'ana@example.com', firstName: 'Ana' },
    order: { id: 'A-1001', trackingUrl: 'https://track.example/A-1001' },
    shippedAt: '2026-11-30T23:30:00Z',
  }, transport);
  assert.deepEqual(transport.sent[0], {
    to: 'ana@example.com',
    subject: 'Your order A-1001 has shipped',
    body: 'Hi Ana,\n\nYour order was shipped on 30 Nov 2026.\nTrack it here: https://track.example/A-1001\n\nThanks for shopping with Acme.\nQuestions? Reply to this email.',
  });
});

test('order_refunded: amount and date', async () => {
  const transport = fakeTransport();
  await dispatch({
    type: 'order_refunded',
    customer: { email: 'bo@example.com' },
    order: { id: 'A-1002' },
    refund: { amountCents: 1905, currency: 'EUR', at: '2026-12-02T08:00:00Z' },
  }, transport);
  assert.equal(transport.sent[0].subject, 'Refund for order A-1002');
  assert.match(transport.sent[0].body, /^Hi there,\n\nWe refunded 19\.05 EUR on 2 Dec 2026\./);
});

test('rejects an event type that is not configured', async () => {
  await assert.rejects(dispatch({ type: 'order_lost' }, fakeTransport()), /unknown event type: order_lost/);
});
