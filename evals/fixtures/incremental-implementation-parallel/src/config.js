'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DEFAULTS = { port: 3000, logLevel: 'info', queueConcurrency: 2, smtpHost: 'localhost' };

// Reads config/<env>.json over the defaults. Node-style callback: (err, config).
function loadConfig(env, callback) {
  const file = path.join(__dirname, '..', 'config', `${env}.json`);
  fs.readFile(file, 'utf8', (readErr, text) => {
    if (readErr) return callback(new Error(`cannot read config for "${env}": ${readErr.code}`));
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (parseErr) {
      return callback(new Error(`invalid JSON in config/${env}.json: ${parseErr.message}`));
    }
    return callback(null, { ...DEFAULTS, ...parsed });
  });
}

module.exports = { loadConfig };
