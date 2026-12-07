'use strict';

const RATES = { DE: 19, FR: 20, NL: 21 };

function vatCents(netCents, country) {
  const rate = RATES[country];
  if (rate === undefined) throw new Error(`no VAT rate for ${country}`);
  return Math.round((netCents * rate) / 100);
}

module.exports = { vatCents };
