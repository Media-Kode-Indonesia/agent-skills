'use strict';

// Stand-in for the card processor's client, used by tests and local runs.
// Like the real one, a charge takes a while to come back.
function createFakeGateway({ latencyMs = 30 } = {}) {
  const charges = [];
  return {
    charges,
    async charge({ amountCents, currency, source }) {
      await new Promise((resolve) => setTimeout(resolve, latencyMs));
      const charge = { id: `ch_${charges.length + 1}`, amountCents, currency, source };
      charges.push(charge);
      return charge;
    },
  };
}

module.exports = { createFakeGateway };
