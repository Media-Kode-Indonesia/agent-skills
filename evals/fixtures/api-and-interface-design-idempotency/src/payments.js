'use strict';

const { randomUUID } = require('node:crypto');

// POST /payments. The HTTP layer authenticates the caller and passes their
// user ID, the parsed JSON body, and the request headers with lower-cased
// names. It writes back whatever the handler returns: { status, body }.
//
// ctx is { store, gateway }. store.payments is a Map of payment ID to payment.

const CURRENCIES = new Set(['IDR', 'USD', 'SGD']);

function problem(status, title, detail) {
  return { status, body: { type: 'about:blank', title, status, detail } };
}

function validate(body) {
  if (!body || typeof body !== 'object') return 'body must be a JSON object';
  if (!Number.isInteger(body.amountCents) || body.amountCents <= 0) return 'amountCents must be a positive integer';
  if (!CURRENCIES.has(body.currency)) return 'currency must be one of IDR, USD, SGD';
  if (typeof body.source !== 'string' || body.source.length === 0) return 'source is required';
  return null;
}

async function createPayment(ctx, userId, body, headers) {
  const error = validate(body);
  if (error) return problem(422, 'Request body failed validation', error);

  const charge = await ctx.gateway.charge({
    amountCents: body.amountCents,
    currency: body.currency,
    source: body.source,
  });

  const payment = {
    id: randomUUID(),
    userId,
    amountCents: body.amountCents,
    currency: body.currency,
    status: 'succeeded',
    chargeId: charge.id,
  };
  ctx.store.payments.set(payment.id, payment);
  return { status: 201, body: payment };
}

module.exports = { createPayment };
