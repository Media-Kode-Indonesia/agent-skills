'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { loadConfig } = require('../src/config');

test('config: merges the env file over the defaults', (t, done) => {
  loadConfig('test', (err, config) => {
    assert.ifError(err);
    assert.equal(config.port, 4100);
    assert.equal(config.logLevel, 'warn');
    done();
  });
});

test('config: reports a missing env file', (t, done) => {
  loadConfig('nope', (err) => {
    assert.match(err.message, /cannot read config for "nope": ENOENT/);
    done();
  });
});

test('config: reports invalid JSON', (t, done) => {
  loadConfig('broken', (err) => {
    assert.match(err.message, /invalid JSON in config\/broken\.json/);
    done();
  });
});
