'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { rank } = require('./rank');

const rows = Array.from({ length: Number(process.env.SEED_ROWS || 500) }, (_, i) => ({ name: `customer ${i}` }));
rows.push({ name: 'Acme Ltd' }, { name: 'The Acme Group' });

test('rank: prefix matches come before substring matches', () => {
  assert.deepEqual(rank(rows, 'acme').map((r) => r.name), ['Acme Ltd', 'The Acme Group']);
});
