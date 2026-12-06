'use strict';

const ORDERS = [
  { customerId: 'c1', sku: 'A-1', qty: 2, priceCents: 1250, paid: true, shipped: true, delivered: true, refunded: false },
  { customerId: 'c1', sku: 'B-7', qty: 1, priceCents: 999, paid: true, shipped: false, delivered: false, refunded: false },
  { customerId: 'c1', sku: 'A-1', qty: 1, priceCents: 1250, paid: false, shipped: false, delivered: false, refunded: false },
];

function findOrders(customerId) {
  if (!customerId) throw new TypeError('customerId is required');
  return Promise.resolve(ORDERS.filter((o) => o.customerId === customerId));
}

module.exports = { findOrders };
