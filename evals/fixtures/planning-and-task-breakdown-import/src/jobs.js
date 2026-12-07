'use strict';

// Job runner used by billing in production. Handlers are registered by name.
// A handler that throws is retried until it has run MAX_ATTEMPTS times; after
// that the job is marked failed. Jobs run one at a time, in enqueue order.
const MAX_ATTEMPTS = 3;

function createJobRunner() {
  const handlers = new Map();
  const jobs = [];

  function register(name, handler) {
    handlers.set(name, handler);
  }

  function enqueue(name, payload) {
    const job = { id: `job-${jobs.length + 1}`, name, payload, status: 'queued', attempts: 0, error: null };
    jobs.push(job);
    return job.id;
  }

  // Runs every queued job to completion. Production calls this on a timer;
  // tests call it directly.
  async function drain() {
    for (const job of jobs) {
      while (job.status === 'queued' || job.status === 'retrying') {
        job.attempts += 1;
        job.status = 'running';
        try {
          await handlers.get(job.name)(job.payload, job);
          job.status = 'done';
        } catch (err) {
          job.error = err.message;
          job.status = job.attempts < MAX_ATTEMPTS ? 'retrying' : 'failed';
        }
      }
    }
  }

  const getJob = (id) => jobs.find((job) => job.id === id);

  return { register, enqueue, drain, getJob };
}

module.exports = { createJobRunner, MAX_ATTEMPTS };
