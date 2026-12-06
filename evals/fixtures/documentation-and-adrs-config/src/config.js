'use strict';

const LEVELS = ['debug', 'info', 'warn', 'error'];

function loadConfig(env = process.env) {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required (for example postgres://user:pass@localhost:5432/tasks)');
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`PORT must be a port number, got "${env.PORT}"`);
  const logLevel = env.LOG_LEVEL ?? 'info';
  if (!LEVELS.includes(logLevel)) throw new Error(`LOG_LEVEL must be one of ${LEVELS.join(', ')}`);
  return { databaseUrl: env.DATABASE_URL, port, logLevel };
}

module.exports = { loadConfig };
