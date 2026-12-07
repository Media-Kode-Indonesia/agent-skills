'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('../src/server');
const { runJobs } = require('../src/worker');
const { main } = require('../src/cli');
const { health } = require('../src/health');
const { transportOptions } = require('../src/mailer');

test('server: listens on the configured port', async () => {
  const { port } = await createApp('test');
  assert.equal(port, 4100);
});

test('worker: runs every job in order', async () => {
  const results = await runJobs('test', [1, 2, 3, 4].map((n) => async () => n * 10));
  assert.deepEqual(results, [10, 20, 30, 40]);
});

test('cli: prints the effective config', async () => {
  const output = await main(['show-config', 'test']);
  assert.equal(JSON.parse(output).smtpHost, 'smtp.test.internal');
});

test('cli: rejects an unknown command', async () => {
  await assert.rejects(main(['explode']), /unknown command: explode/);
});

test('health: 200 when config loads, 503 when it does not', async () => {
  assert.equal((await health('test')).status, 200);
  const broken = await health('broken');
  assert.equal(broken.status, 503);
  assert.match(broken.body.config.error, /invalid JSON/);
});

test('mailer: uses the configured SMTP host', async () => {
  assert.deepEqual(await transportOptions('test'), { host: 'smtp.test.internal', port: 587, secure: false });
});
