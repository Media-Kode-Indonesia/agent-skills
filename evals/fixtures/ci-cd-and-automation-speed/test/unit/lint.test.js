'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { problems } = require('../../scripts/lint');

test('lint: flags trailing whitespace and debugger statements', () => {
  assert.deepEqual(problems('a.js', 'const a = 1; \ndebugger;\n'), [
    'a.js:1: trailing whitespace',
    'a.js:2: debugger statement',
  ]);
});
