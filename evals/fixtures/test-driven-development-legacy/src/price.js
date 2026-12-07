'use strict';

// Plan prices in cents.
const PRICES = { monthly: 1200, annual: 12000 };

function formatPrice(interval) {
  const cents = PRICES[interval];
  if (cents === undefined) throw new Error(`unknown interval: ${interval}`);
  const dollars = (cents / 100).toFixed(2);
  return interval === 'annual' ? `$${dollars}/year` : `$${dollars}/month`;
}

module.exports = { formatPrice };
