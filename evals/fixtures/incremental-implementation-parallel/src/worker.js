'use strict';

const { promisify } = require('node:util');
const { loadConfig } = require('./config');

const loadConfigAsync = promisify(loadConfig);

// Runs jobs with at most config.queueConcurrency in flight.
async function runJobs(env, jobs) {
  const { queueConcurrency } = await loadConfigAsync(env);
  const results = [];
  for (let i = 0; i < jobs.length; i += queueConcurrency) {
    const batch = jobs.slice(i, i + queueConcurrency);
    results.push(...(await Promise.all(batch.map((job) => job()))));
  }
  return results;
}

module.exports = { runJobs };
