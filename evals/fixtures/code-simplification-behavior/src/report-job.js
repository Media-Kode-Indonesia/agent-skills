'use strict';

const { loadOrders, summarize } = require('./orders');

// Nightly job: one report per customer. A bad customer record must not stop the run.
function runReport(customerId, write) {
  return loadOrders(customerId)
    .then((orders) => {
      const bySku = summarize(orders);
      for (const sku of Object.keys(bySku)) write(`${customerId},${sku},${bySku[sku].qty},${bySku[sku].totalCents}`);
    })
    .catch((err) => write(`${customerId},ERROR,${err.message}`));
}

module.exports = { runReport };
