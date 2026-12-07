'use strict';

function orderTotal(items) {
  return items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);
}

function overdue(invoices, today) {
  return invoices.filter((invoice) => !invoice.paid && invoice.dueDate < today);
}

module.exports = { orderTotal, overdue };
