'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Outbox } = require('../src/outbox');

// A transport whose latency varies the way the real network's does.
function jitteryTransport() {
  return { send: () => new Promise((resolve) => setTimeout(resolve, Math.random() * 40)) };
}

test('delivers every queued message', async () => {
  const outbox = new Outbox(jitteryTransport());
  outbox.enqueue('a');
  outbox.enqueue('b');
  await new Promise((resolve) => setTimeout(resolve, 25)); // give delivery time to finish
  assert.deepEqual([...outbox.delivered].sort(), ['a', 'b']);
});
