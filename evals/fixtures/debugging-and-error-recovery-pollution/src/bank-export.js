'use strict';

const { configure } = require('./settings');
const { toCents } = require('./money');

// Payout file for the bank's bulk-transfer upload: one "account;cents" line
// per payout. The bank's spec requires banker's rounding (half to even).
// Runs inside the API process whenever finance clicks "Export payouts".
function exportForBank(payouts) {
  configure({ roundingMode: 'half-even' });
  return payouts.map((payout) => `${payout.account};${toCents(payout.amountMills)}`).join('\n');
}

module.exports = { exportForBank };
