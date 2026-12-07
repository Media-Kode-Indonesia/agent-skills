'use strict';

// A small in-process counter registry, rendered in the Prometheus text format.
const counters = new Map();

function key(name, labels) {
  const pairs = Object.entries(labels).map(([k, v]) => `${k}="${v}"`);
  return `${name}{${pairs.join(',')}}`;
}

function inc(name, labels = {}) {
  const k = key(name, labels);
  counters.set(k, (counters.get(k) || 0) + 1);
}

function render() {
  return [...counters].map(([k, v]) => `${k} ${v}`).join('\n') + '\n';
}

function reset() {
  counters.clear();
}

module.exports = { inc, render, reset };
