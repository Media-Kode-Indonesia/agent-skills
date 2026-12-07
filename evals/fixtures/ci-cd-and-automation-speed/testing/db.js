'use strict';

// Shared database for the integration tests: one JSON file that each test
// file resets and seeds. Two test files running at once overwrite each other.
const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, '..', '.data', 'test-db.json');
const SEED_ROWS = Number(process.env.SEED_ROWS || 500);

function seed(table, makeRow) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const rows = Array.from({ length: SEED_ROWS }, (_, i) => makeRow(i));
  fs.writeFileSync(FILE, JSON.stringify({ table, rows }));
  // Stands in for booting the app against the seeded database.
  return new Promise((resolve) => setTimeout(resolve, 50));
}

function load(table) {
  const db = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  if (db.table !== table) throw new Error(`expected the ${table} seed, found ${db.table}`);
  return db.rows;
}

module.exports = { seed, load, SEED_ROWS };
