'use strict';

const http = require('node:http');
const { charge } = require('./payments');
const metrics = require('./metrics');

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function createApp({ paymentsUrl, queue }) {
  const orders = new Map();
  let nextId = 1000;

  return http.createServer(async (req, res) => {
    console.log('[req]', req.method, req.url, JSON.stringify(req.headers));
    res.on('finish', () => {
      metrics.inc('http_requests_total', { method: req.method, path: req.url, status: String(res.statusCode) });
    });

    try {
      if (req.method === 'POST' && req.url === '/orders') {
        const body = await readBody(req);
        console.log('[orders] creating order', JSON.stringify(body));
        const amountCents = body.items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);

        let payment;
        try {
          payment = await charge({ amountCents, card: body.card }, { baseUrl: paymentsUrl });
        } catch (err) {
          console.log('[payments] charge failed', err.message);
          return send(res, 502, { error: 'payment failed' });
        }

        const id = String(nextId++);
        orders.set(id, { id, email: body.customerEmail, amountCents, paymentId: payment.id });
        queue.push({ type: 'receipt', orderId: id, email: body.customerEmail, amountCents });
        console.log('[orders] created order', id);
        return send(res, 201, { id, amountCents });
      }

      const match = req.method === 'GET' && req.url.match(/^\/orders\/([^/?]+)$/);
      if (match) {
        const order = orders.get(match[1]);
        return order ? send(res, 200, order) : send(res, 404, { error: 'not found' });
      }

      if (req.method === 'GET' && req.url === '/metrics') {
        res.writeHead(200, { 'content-type': 'text/plain; version=0.0.4' });
        return res.end(metrics.render());
      }

      return send(res, 404, { error: 'not found' });
    } catch (err) {
      console.log('[error]', err);
      return send(res, 500, { error: 'internal error' });
    }
  });
}

module.exports = { createApp };
