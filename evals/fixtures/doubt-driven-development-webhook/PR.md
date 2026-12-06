# Credit accounts from payment webhooks

Adds `handlePaymentSucceeded`, called for every `payment.succeeded` delivery from
the payment provider.

The handler is idempotent: a duplicate delivery of the same event is ignored, so
an account is credited exactly once per event. Covered by
`test/webhooks.test.js`. Ready to merge.

## Provider delivery behavior (from their docs)

- Deliveries are at-least-once. The provider retries on any non-2xx response or
  timeout, for up to three days.
- Retries can overlap: a retry may arrive while the first delivery is still
  being processed, and on a different instance of our service.
