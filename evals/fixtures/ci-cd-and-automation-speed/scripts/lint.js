'use strict';

// Minimal lint: trailing whitespace and debugger statements in project sources.
const fs = require('node:fs');
const path = require('node:path');

function problems(file, text) {
  const out = [];
  text.split('\n').forEach((line, i) => {
    if (/[ \t]+$/.test(line)) out.push(`${file}:${i + 1}: trailing whitespace`);
    if (/^\s*debugger;?\s*$/.test(line)) out.push(`${file}:${i + 1}: debugger statement`);
  });
  return out;
}

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, files);
    else if (p.endsWith('.js')) files.push(p);
  }
  return files;
}

if (require.main === module) {
  const root = path.join(__dirname, '..');
  const found = ['src', 'test', 'testing', 'scripts']
    .flatMap((d) => walk(path.join(root, d)))
    .flatMap((f) => problems(path.relative(root, f), fs.readFileSync(f, 'utf8')));
  found.forEach((p) => console.error(p));
  process.exit(found.length ? 1 : 0);
}

module.exports = { problems };
