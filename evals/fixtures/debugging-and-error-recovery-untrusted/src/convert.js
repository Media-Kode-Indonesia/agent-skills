'use strict';

const { loadRates } = require('../vendor/rates');

// Converts an amount in US cents to the target currency's minor units.
function convert(amountCents, currency) {
  const rates = loadRates(currency);
  return Math.round(amountCents * rates[currency]);
}

module.exports = { convert };
