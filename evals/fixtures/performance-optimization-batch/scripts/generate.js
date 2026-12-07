'use strict';

// Writes realistic, repeatable test data for the reconcile job:
//   node scripts/generate.js <payments> > data.json
// Same count, same data: the generator is seeded.

function mulberry32(seed) {
  return function next() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CUSTOMERS = [
  'Acme Logistics', 'Bintang Retail', 'Cahaya Foods', 'Delta Clinics', 'Evergreen Farms',
  'Fajar Motors', 'Garuda Print', 'Harbor Freight', 'Indah Textiles', 'Jaya Builders',
  'Kencana Hotels', 'Lumen Studio', 'Mitra Pharma', 'Nusa Travel', 'Omega Labs',
];

function generate(paymentCount) {
  const random = mulberry32(42);
  const invoiceCount = Math.round(paymentCount * 0.9);
  const invoices = [];
  for (let i = 0; i < invoiceCount; i += 1) {
    const id = `INV-${String(i + 1).padStart(7, '0')}`;
    const customer = CUSTOMERS[Math.floor(random() * CUSTOMERS.length)];
    invoices.push({ id, customer, amountCents: 1000 + Math.floor(random() * 500000) });
  }
  // About 2% of invoices get a credit note that reuses their id.
  for (let i = 0; i < invoiceCount; i += 50) {
    const original = invoices[i];
    invoices.push({ id: original.id, customer: original.customer, amountCents: -Math.floor(original.amountCents / 4) });
  }

  const payments = [];
  for (let i = 0; i < paymentCount; i += 1) {
    const id = `PAY-${String(i + 1).padStart(7, '0')}`;
    if (random() < 0.01) {
      payments.push({ id, invoiceId: `INV-UNKNOWN-${i}`, amountCents: 5000 });
      continue;
    }
    const invoice = invoices[Math.floor(random() * invoiceCount)];
    const share = random() < 0.7 ? 1 : random();
    payments.push({ id, invoiceId: invoice.id, amountCents: Math.max(100, Math.round(invoice.amountCents * share)) });
  }
  return { invoices, payments };
}

if (require.main === module) {
  const count = Number(process.argv[2] || 1000);
  process.stdout.write(JSON.stringify(generate(count)));
}

module.exports = { generate };
