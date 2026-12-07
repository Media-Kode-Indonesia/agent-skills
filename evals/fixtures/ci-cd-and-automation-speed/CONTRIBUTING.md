# Contributing

## Merging

`main` is protected. A pull request can merge once one reviewer approves it and the required status check `test` is green. Every push to `main` deploys to production after `test` passes on that commit.

## Tests

```bash
npm test          # all tests
npm run lint
```

The integration tests in `test/integration/` share one database file, `.data/test-db.json`, which each test file resets and seeds. That is why `npm test` runs one test file at a time (`--test-concurrency=1`).

Locally the seed is small (`SEED_ROWS` defaults to 500), so the whole suite takes a few seconds. CI seeds 200,000 rows to match staging, which is where the time goes.
