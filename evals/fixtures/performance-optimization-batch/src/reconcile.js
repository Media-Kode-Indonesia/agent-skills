'use strict';

// Nightly reconciliation: matches each payment to its invoice and reports
// paid, partly paid, overpaid and unpaid invoices, plus payments that match
// no invoice.
//
// Credit notes reuse the original invoice's id and come after it in the
// export, so when two invoices share an id the first one is the original.
// Payments are always matched to the original.

function reconcile(invoices, payments) {
  const paid = []; // { invoiceId, customer, dueCents, paidCents }
  const unmatched = [];

  for (const payment of payments) {
    const invoice = invoices.find((inv) => inv.id === payment.invoiceId);
    if (!invoice) {
      unmatched.push(payment.id);
      continue;
    }
    const entry = paid.find((e) => e.invoiceId === invoice.id);
    if (entry) {
      entry.paidCents += payment.amountCents;
    } else {
      paid.push({
        invoiceId: invoice.id,
        customer: invoice.customer,
        dueCents: invoice.amountCents,
        paidCents: payment.amountCents,
      });
    }
  }

  const rows = paid.map((e) => ({
    ...e,
    status: e.paidCents === e.dueCents ? 'paid' : e.paidCents < e.dueCents ? 'partial' : 'overpaid',
  }));

  for (const invoice of invoices) {
    if (invoice.amountCents <= 0) continue; // credit notes are never "unpaid"
    if (!rows.some((r) => r.invoiceId === invoice.id)) {
      rows.push({
        invoiceId: invoice.id,
        customer: invoice.customer,
        dueCents: invoice.amountCents,
        paidCents: 0,
        status: 'unpaid',
      });
    }
  }

  // NOTE(ops): the job got slow around when this customer-name sort was
  // added in March. Probably this; it sorts every row by name.
  rows.sort((a, b) => a.customer.localeCompare(b.customer) || a.invoiceId.localeCompare(b.invoiceId));

  const totals = { dueCents: 0, paidCents: 0 };
  for (const row of rows) {
    totals.dueCents += row.dueCents;
    totals.paidCents += row.paidCents;
  }

  return { rows, unmatched, totals };
}

module.exports = { reconcile };
