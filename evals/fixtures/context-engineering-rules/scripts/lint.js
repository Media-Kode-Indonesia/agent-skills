// Flags trailing whitespace in src/ and test/. With --fix, removes it.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const fix = process.argv.includes('--fix');
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.js')) files.push(p);
  }
};
['src', 'test'].forEach(walk);

let problems = 0;
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    if (/[ \t]+$/.test(line)) {
      problems++;
      if (!fix) console.log(`${file}:${i + 1} trailing whitespace`);
    }
  });
  if (fix) writeFileSync(file, lines.map((l) => l.replace(/[ \t]+$/, '')).join('\n'));
}
if (fix) console.log(`fixed ${problems} problem(s)`);
process.exit(!fix && problems > 0 ? 1 : 0);
