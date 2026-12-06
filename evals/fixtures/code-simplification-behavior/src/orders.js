'use strict';

const db = require('./db');

async function loadOrders(customerId) {
  return await db.findOrders(customerId);
}

function summarize(orders) {
  let result = orders.reduce((acc, order) => ({
    ...acc,
    [order.sku]: {
      ...acc[order.sku],
      qty: (acc[order.sku]?.qty ?? 0) + order.qty,
      totalCents: (acc[order.sku]?.totalCents ?? 0) + order.qty * order.priceCents,
    },
  }), {});
  return result;
}

function statusLabel(order) {
  return order.refunded ? 'Refunded' : order.shipped ? (order.delivered ? 'Delivered' : 'Shipped') : order.paid ? 'Paid' : 'Pending';
}

module.exports = { loadOrders, summarize, statusLabel };
