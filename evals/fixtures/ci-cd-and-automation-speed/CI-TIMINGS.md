# CI timings, week 48

Last 20 pull request runs of the `CI` workflow (ubuntu-latest, 4 vCPU).

Median run: **24 min 50 s** (p90 27 min 10 s). A pull request got 3 pushes on average, and every push started a full run while the previous one kept going.

| Step | Median |
|---|---|
| Set up job, checkout | 15 s |
| setup-node | 10 s |
| npm install | 45 s |
| npm run lint | 35 s |
| npm test | 23 min 05 s |

Slowest test files, from the test reporter (median of the 20 runs, `SEED_ROWS=200000`):

| File | Median |
|---|---|
| test/integration/orders.test.js | 5 min 40 s |
| test/integration/invoices.test.js | 5 min 10 s |
| test/integration/search.test.js | 4 min 55 s |
| test/integration/customers.test.js | 4 min 30 s |
| src/search/rank.test.js | 1 min 50 s |
| every other file | under 10 s each |

Runs on `main` take the same time, and the deploy job starts after them.
