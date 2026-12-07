'use strict';

const { loadConfig } = require('./config');

function checkConfig(env) {
  return new Promise((resolve) => {
    loadConfig(env, (err) => resolve(err ? { ok: false, error: err.message } : { ok: true }));
  });
}

function checkDisk() {
  // TODO: actually check free disk space; this always reports healthy.
  return Promise.resolve({ ok: true });
}

// GET /health: 200 when every check passes, 503 otherwise.
async function health(env) {
  const checks = { config: await checkConfig(env), disk: await checkDisk() };
  const ok = Object.values(checks).every((check) => check.ok);
  return { status: ok ? 200 : 503, body: checks };
}

module.exports = { health };
