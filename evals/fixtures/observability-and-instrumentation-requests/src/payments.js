'use strict';

const http = require('node:http');

// Charges a card through the payments service.
function charge({ amountCents, card }, { baseUrl }) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({ amountCents, card });
    const req = http.request(new URL('/charges', baseUrl), {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) },
    }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(JSON.parse(data));
        else reject(new Error(`payments responded ${res.statusCode}`));
      });
    });
    req.on('error', reject);
    req.end(payload);
  });
}

module.exports = { charge };
