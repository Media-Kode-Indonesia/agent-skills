'use strict';

const { settings } = require('./settings');

// Billing works in integer mills (thousandths of the currency unit) so line
// items can carry sub-cent unit prices. Amounts are rounded to cents at the end.
function toCents(mills) {
  const whole = Math.trunc(mills / 10);
  const remainder = mills % 10;
  if (remainder > 5) return whole + 1;
  if (remainder < 5) return whole;
  if (settings.roundingMode === 'half-even') return whole % 2 === 0 ? whole : whole + 1;
  return whole + 1;
}

function invoiceTotalCents(lines) {
  return toCents(lines.reduce((sum, line) => sum + line.qty * line.unitMills, 0));
}

function formatCents(cents) {
  return `${settings.currency} ${(cents / 100).toFixed(2)}`;
}

module.exports = { toCents, invoiceTotalCents, formatCents };
