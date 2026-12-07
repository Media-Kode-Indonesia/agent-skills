'use strict';

const http = require('node:http');
const { loadConfig } = require('./config');

function readConfig(env) {
  return new Promise((resolve, reject) => {
    loadConfig(env, (err, config) => (err ? reject(err) : resolve(config)));
  });
}

async function createApp(env) {
  const config = await readConfig(env);
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
  });
  return { server, port: config.port };
}

module.exports = { createApp };
