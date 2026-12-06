# Migrations

`npm run migrate` applies every pending file in this directory in file-name
order and records it in `schema_migrations`. It needs `DATABASE_URL`.

- Each file runs inside a single transaction (`psql --single-transaction`).
- A file whose name ends in `.notx.sql` runs without a wrapping transaction;
  each statement in it commits on its own.
- Every migration has a down file with the same name in `migrations/down/`.
