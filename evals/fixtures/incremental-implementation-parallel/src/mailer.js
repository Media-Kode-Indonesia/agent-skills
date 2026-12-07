'use strict';

const { promisify } = require('node:util');
const { loadConfig } = require('./config');

// Builds the SMTP transport options for the configured host.
async function transportOptions(env) {
  const config = await promisify(loadConfig)(env);
  return { host: config.smtpHost, port: 587, secure: false };
}

module.exports = { transportOptions };
