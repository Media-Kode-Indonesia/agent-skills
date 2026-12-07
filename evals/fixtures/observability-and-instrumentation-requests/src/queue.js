'use strict';

// In-process job queue. start() runs once at boot and polls for jobs.
function createQueue() {
  const jobs = [];
  let timer = null;
  let running = false;

  async function drain(handler) {
    if (running) return;
    running = true;
    while (jobs.length) {
      const job = jobs.shift();
      try {
        await handler(job);
      } catch (err) {
        console.log('[queue] job failed', err.message);
      }
    }
    running = false;
  }

  return {
    push(job) {
      jobs.push(job);
    },
    start(handler) {
      timer = setInterval(() => drain(handler), 20);
      timer.unref();
    },
    stop() {
      clearInterval(timer);
    },
    size() {
      return jobs.length + (running ? 1 : 0);
    },
  };
}

module.exports = { createQueue };
