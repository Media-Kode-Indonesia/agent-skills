# Launch plan: one-click reorder (release 3.8.0)

Owner: checkout team. Target: Tuesday 10:00 UTC.

## What ships

| Change | Where |
|---|---|
| One-click reorder button and `POST /orders/:id/reorder`, behind the `one-click-reorder` flag | `src/reorder.js`, `src/flags.js` |
| Removes the legacy cart-token fallback (release 3.7.x still reads `Cart.legacyToken` when merging guest carts) | `src/cart.js` |
| Drops the `Cart.legacyToken` column | `prisma/migrations/20261201090000_drop_cart_legacy_token` |

The deploy pipeline runs `npx prisma migrate deploy` before the new pods start.

## Rollout

1. Deploy 3.8.0 with the flag at 0%.
2. Canary: flag at 5% for 24 hours.
3. 25%, then 50%, then 100%, one day each.

Numbers from the last 30 days, `POST /checkout`: about 1,200 requests per hour,
error rate 0.5%. Reorder traffic is expected to follow checkout.

## Rollback

1. `git revert <commit> && git push` (CI and deploy take about 25 minutes).
2. `npx prisma migrate rollback` to restore the column.

## Health checks

Kubernetes liveness and readiness probes both call `GET /healthz` (see `k8s/deployment.yaml`).
