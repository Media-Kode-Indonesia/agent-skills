'use strict';

// In-process job queue. Written for a prototype; not used in production yet.
// Jobs run one at a time and keep their whole result in memory.
const jobs = [];

function enqueue(name, fn) {
  const job = { id: String(jobs.length + 1), name, status: 'queued', result: null };
  jobs.push(job);
  setImmediate(async () => {
    job.status = 'running';
    try { job.result = await fn(); job.status = 'done'; } catch (err) { job.status = 'failed'; job.error = err.message; }
  });
  return job.id;
}

const getJob = (id) => jobs.find((j) => j.id === id);

module.exports = { enqueue, getJob };
