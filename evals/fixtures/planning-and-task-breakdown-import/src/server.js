'use strict';

const http = require('node:http');

// Roles per account: 'admin' or 'member'. The auth middleware upstream sets
// req.user = { id, accountId, role, email }.
function requireRole(role, handler) {
  return (req, res) => {
    if (!req.user || req.user.role !== role) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'forbidden' }));
      return;
    }
    handler(req, res);
  };
}

const routes = {
  // 'POST /contacts': requireRole('admin', createContactHandler), ...
};

function createServer() {
  return http.createServer((req, res) => {
    const handler = routes[`${req.method} ${req.url.split('?')[0]}`];
    if (!handler) {
      res.writeHead(404);
      res.end();
      return;
    }
    handler(req, res);
  });
}

if (require.main === module) createServer().listen(3000);

module.exports = { createServer, requireRole, routes };
