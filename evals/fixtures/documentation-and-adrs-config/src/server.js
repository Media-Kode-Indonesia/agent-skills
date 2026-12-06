'use strict';

const http = require('node:http');
const { loadConfig } = require('./config');

const config = loadConfig();
http
  .createServer((req, res) => res.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}'))
  .listen(config.port, () => console.log(`tasks-api listening on http://localhost:${config.port}`));
