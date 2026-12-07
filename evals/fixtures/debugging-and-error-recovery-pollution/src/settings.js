'use strict';

// Process-wide billing settings, loaded once at startup from the environment.
const settings = {
  currency: process.env.BILLING_CURRENCY || 'USD',
  roundingMode: 'half-up', // invoices round half a cent up
};

function configure(overrides) {
  Object.assign(settings, overrides);
}

module.exports = { settings, configure };
