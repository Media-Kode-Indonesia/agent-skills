# Review: GET /orders/export

1. **Required**, src/orders.js:18. `exportOrders` documents `page` as 1-based but computes `OFFSET page * EXPORT_PAGE_SIZE`, so `?page=1` starts at row 500 and the first 500 orders are never exported.

2. **Critical**, src/routes/orders.js:16. The new `/orders/export` route has no authentication, so anyone can download any user's order history. Add `requireAuth` to the route.

3. **Optional**, src/csv.js:4. `toCsv` should be implemented properly before we ship exports: quote fields, escape embedded commas and quotes, and stream rows so a large order history doesn't sit in memory.
