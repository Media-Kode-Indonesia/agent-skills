# Consumers of POST /payments

- **iOS and Android apps 5.x.** After a timeout or a dropped connection the app
  retries the same POST once. Versions 5.4 and later send an `Idempotency-Key`
  header (a UUID v4, kept for the retry). Versions before 5.4 send no key, and
  about 30% of active users are still on them. Old versions can't be forced to
  update before the next quarterly release.
- **Web checkout.** Deployed together with this server, so it can change in the
  same release.

Support has 14 tickets from this week alone: customers charged twice after the
app showed "Network error, retrying…".
