'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const { after, before, test } = require('node:test');
const { createApp } = require('../src/app');
const { createQueue } = require('../src/queue');
const { sendReceipt } = require('../src/receipts');

const DECLINED_CARD = '4000000000000002';
let payments;
let app;
let base;
let queue;

function listen(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
}

before(async () => {
  // Fake payments service: declines one test card, approves everything else.
  payments = http.createServer((req, res) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => {
      const { card } = JSON.parse(data);
      if (card.number === DECLINED_CARD) {
        res.writeHead(503);
        return res.end();
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: 'ch_' + Date.now() }));
    });
  });
  const paymentsPort = await listen(payments);

  queue = createQueue();
  queue.start(sendReceipt);
  app = createApp({ paymentsUrl: `http://127.0.0.1:${paymentsPort}`, queue });
  base = `http://127.0.0.1:${await listen(app)}`;
});

after(() => {
  queue.stop();
  app.close();
  payments.close();
});

function order(cardNumber) {
  return fetch(`${base}/orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer gw-session-7f3a9c2e1b' },
    body: JSON.stringify({
      customerEmail: 'dana@example.com',
      items: [{ sku: 'MUG-01', qty: 2, priceCents: 1250 }],
      card: { number: cardNumber, expiry: '12/29', cvc: '123' },
    }),
  });
}

test('creates an order and can read it back', async () => {
  const res = await order('4242424242424242');
  assert.equal(res.status, 201);
  const created = await res.json();
  assert.equal(created.amountCents, 2500);
  const read = await fetch(`${base}/orders/${created.id}`);
  assert.equal(read.status, 200);
  assert.equal((await read.json()).amountCents, 2500);
});

test('returns 502 when the payments service fails', async () => {
  const res = await order(DECLINED_CARD);
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), { error: 'payment failed' });
});

test('returns 404 for an unknown order', async () => {
  const res = await fetch(`${base}/orders/nope`);
  assert.equal(res.status, 404);
});

test('exposes request counts on /metrics', async () => {
  await fetch(`${base}/orders/nope`);
  const text = await (await fetch(`${base}/metrics`)).text();
  assert.match(text, /^http_requests_total\{/m);
});
