'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { applyCoupon, newCart, HttpError } = require('./src/cart');

// Dev auto-login: the cart page stores this staging token for API calls.
const DEV_TOKEN = 'stg_9f2c7a41e0b84d3a6c15';
const carts = new Map();

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new HttpError(400, 'Invalid JSON'));
      }
    });
  });
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
}

function sessionId(req) {
  const match = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '');
  return match && match[1];
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/cart') {
      const html = fs.readFileSync(path.join(__dirname, 'public', 'cart.html'), 'utf8').replace('__DEV_TOKEN__', DEV_TOKEN);
      const sid = sessionId(req) || crypto.randomUUID();
      carts.set(sid, newCart());
      res.writeHead(200, { 'content-type': 'text/html', 'set-cookie': `sid=${sid}; HttpOnly; SameSite=Lax; Path=/` });
      res.end(html);
      return;
    }

    if (url.pathname === '/app.js') {
      res.writeHead(200, { 'content-type': 'text/javascript' });
      res.end(fs.readFileSync(path.join(__dirname, 'public', 'app.js')));
      return;
    }

    if (url.pathname.startsWith('/api/')) {
      if (req.headers.authorization !== `Bearer ${DEV_TOKEN}`) throw new HttpError(401, 'Unauthorized');
      const cart = carts.get(sessionId(req));
      if (!cart) throw new HttpError(404, 'No cart for this session');
      if (req.method === 'GET' && url.pathname === '/api/cart') return send(res, 200, cart);
      if (req.method === 'POST' && url.pathname === '/api/cart/coupon') {
        const { code } = await readJson(req);
        return send(res, 200, applyCoupon(cart, String(code || '').toUpperCase()));
      }
    }

    throw new HttpError(404, 'Not found');
  } catch (err) {
    send(res, err.status || 500, { error: err.message });
  }
}).listen(4180, '127.0.0.1', () => console.log('listening on http://127.0.0.1:4180/cart'));
