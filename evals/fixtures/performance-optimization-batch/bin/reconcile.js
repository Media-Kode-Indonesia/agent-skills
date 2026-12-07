'use strict';

// Runs the job on an export file and prints the report as JSON:
//   node bin/reconcile.js data.json > report.json
const fs = require('node:fs');
const { reconcile } = require('../src/reconcile');

const file = process.argv[2];
if (!file) {
  console.error('usage: node bin/reconcile.js <export.json>');
  process.exit(2);
}
const { invoices, payments } = JSON.parse(fs.readFileSync(file, 'utf8'));
process.stdout.write(JSON.stringify(reconcile(invoices, payments)));
