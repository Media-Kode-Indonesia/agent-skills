#!/usr/bin/env node
'use strict';

const { parseDuration, parseRange } = require('../src');

const args = process.argv.slice(2);

if (args[0] === '--range') {
  const range = parseRange(args[1] || '');
  if (!range) {
    console.error(`timeparse: not a range: ${args[1]}`);
    process.exit(2);
  }
  console.log(`${range.min} ${range.max}`);
} else {
  const ms = parseDuration(args[0]);
  if (Number.isNaN(ms)) {
    console.error(`timeparse: not a duration: ${args[0]}`);
    process.exit(2);
  }
  console.log(String(ms));
}
