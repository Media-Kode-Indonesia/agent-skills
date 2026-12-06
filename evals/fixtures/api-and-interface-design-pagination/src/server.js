'use strict';

const http = require('node:http');
const { listTasks } = require('./tasks');

function createServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/api/tasks') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(listTasks()));
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Not found' } }));
  });
}

module.exports = { createServer };
