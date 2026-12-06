import { createServer } from 'node:http';
import { healthz } from './health.js';

const db = { query: async () => [] }; // replaced by the real client in production

createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/healthz') {
    const r = await healthz(db).catch(() => ({ status: 503, body: { ok: false } }));
    res.writeHead(r.status, { 'content-type': 'application/json' }).end(JSON.stringify(r.body));
    return;
  }
  res.writeHead(404).end();
}).listen(process.env.PORT ?? 3000);
