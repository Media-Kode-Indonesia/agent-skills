# INC-412: checkout failures, 2026-11-28

**Impact.** From 14:05 to 14:40 UTC about 9% of checkouts failed with "payment failed". Support received 61 complaints.

**What on-call saw.** `POST /orders` returned 502 in bursts. The orders-service logs showed `[payments] charge failed payments responded 503`, but on-call could not tell which order or which customer a failure belonged to. Lines from concurrent requests interleave, and nothing ties a request's lines together. The payments team asked for our request IDs so they could look up their side, and we had none to give. A customer who said they were charged but got no receipt could not be traced either.

**Side findings.**

- On the same day our metrics vendor throttled us: `http_requests_total` had grown to about 180,000 series.
- The security review of the incident found `Authorization` headers and full card numbers in our logs. Logs are kept for 30 days in a third-party log store.

**Action item for orders-service.** On-call must be able to follow one checkout from the incoming request through the payments call to the receipt, and hand the payments team an ID they can search for.

The payments service logs the `X-Request-Id` header of every request it receives.
