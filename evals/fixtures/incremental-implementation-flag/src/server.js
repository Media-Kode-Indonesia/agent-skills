'use strict';

const http = require('node:http');
const store = require('./store');
const { renderTaskList } = require('./ui');

function createServer() {
  return http.createServer(async (req, res) => {
    const userId = req.headers['x-user-id']; // set by the auth proxy in front of this service
    if (!userId) { res.writeHead(401).end(); return; }

    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, { 'content-type': 'text/html' }).end(renderTaskList(store.listTasks(userId)));
      return;
    }

    if (req.method === 'GET' && req.url === '/api/tasks') {
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(store.listTasks(userId)));
      return;
    }

    // Task sharing: work in progress (see NOTES.md)
    const share = req.method === 'POST' && req.url.match(/^\/api\/tasks\/([^/]+)\/share$/);
    if (share) {
      const task = store.getTask(share[1]);
      if (!task) { res.writeHead(404).end(); return; }
      let body = '';
      for await (const chunk of req) body += chunk;
      const email = new URLSearchParams(body).get('email');
      // TODO: only the owner may share; look up the user by email; send the invite email
      task.sharedWith.push(email);
      res.writeHead(204).end();
      return;
    }

    res.writeHead(404).end();
  });
}

if (require.main === module) createServer().listen(process.env.PORT || 3000);

module.exports = { createServer };
