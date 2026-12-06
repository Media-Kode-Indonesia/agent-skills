'use strict';

const http = require('node:http');
const { listUsers, renderUsers } = require('./admin/users');

// The admin app has one page today: /admin/users.
function createServer(db) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== '/admin/users') {
      res.writeHead(404).end('Not found');
      return;
    }
    const params = { q: url.searchParams.get('q') || '', page: url.searchParams.get('page') || 1 };
    const { rows } = await listUsers(db, params);
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(renderUsers(rows, params));
  });
}

module.exports = { createServer };
