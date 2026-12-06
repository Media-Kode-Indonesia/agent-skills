import { createServer } from 'node:http';
import { handleCreate, handleGet, handleList } from './api/tasks.js';

const send = (res, { status, body }) =>
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/tasks') return send(res, handleList());
  const match = url.pathname.match(/^\/tasks\/([^/]+)$/);
  if (req.method === 'GET' && match) return send(res, handleGet(match[1]));
  if (req.method === 'POST' && url.pathname === '/tasks') {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      let body;
      try { body = JSON.parse(raw || '{}'); } catch { body = null; }
      send(res, handleCreate(body));
    });
    return;
  }
  send(res, { status: 404, body: { error: { code: 'NOT_FOUND', message: 'no such route' } } });
}).listen(process.env.PORT ?? 3000);
