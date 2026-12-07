'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createJobRunner } = require('../src/jobs');

test('jobs: runs a queued job once when it succeeds', async () => {
  const runner = createJobRunner();
  let runs = 0;
  runner.register('noop', async () => { runs += 1; });
  const id = runner.enqueue('noop', {});
  await runner.drain();
  assert.equal(runs, 1);
  assert.equal(runner.getJob(id).status, 'done');
});

test('jobs: retries a failing job up to three attempts, then marks it failed', async () => {
  const runner = createJobRunner();
  let runs = 0;
  runner.register('flaky', async () => { runs += 1; throw new Error('boom'); });
  const id = runner.enqueue('flaky', {});
  await runner.drain();
  assert.equal(runs, 3);
  assert.equal(runner.getJob(id).status, 'failed');
});
