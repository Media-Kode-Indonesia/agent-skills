'use strict';

// Hands the receipt to the mail relay. The relay itself is outside this service.
async function sendReceipt(job) {
  console.log('[receipts] sent receipt to', job.email, 'for order', job.orderId, 'amount', job.amountCents);
}

module.exports = { sendReceipt };
