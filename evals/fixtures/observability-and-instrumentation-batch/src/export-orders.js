import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { toCsvRow } from './csv.js';

try {
  const orders = JSON.parse(readFileSync(new URL('../data/orders.json', import.meta.url), 'utf8'));
  const paid = orders.filter((o) => o.status === 'paid');
  const rows = paid.map(toCsvRow);
  mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../out/orders.csv', import.meta.url), ['id,customer,amount,paidAt', ...rows].join('\n') + '\n');
  console.log(`Export done, ${rows.length} orders written`);
} catch (err) {
  console.log('Something went wrong with the export: ' + err);
}
process.exit(0);
