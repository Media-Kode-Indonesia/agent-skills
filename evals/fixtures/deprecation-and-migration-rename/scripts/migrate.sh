#!/bin/sh
# Applies pending migrations in file-name order. See migrations/README.md.
set -eu
export PGOPTIONS="${PGOPTIONS:-} -c client_min_messages=warning"
: "${DATABASE_URL:?DATABASE_URL is required}"
run() { psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
run -c "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
for f in migrations/*.sql; do
  name=$(basename "$f")
  if [ -n "$(run -tA -c "SELECT 1 FROM schema_migrations WHERE name = '$name'")" ]; then continue; fi
  case "$name" in
    *.notx.sql) run -f "$f" ;;
    *) run --single-transaction -f "$f" ;;
  esac
  run -c "INSERT INTO schema_migrations (name) VALUES ('$name')"
  echo "applied $name"
done
