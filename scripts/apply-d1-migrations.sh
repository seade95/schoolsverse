#!/usr/bin/env bash
set -euo pipefail

DB="schoolsverse-db"
MIGRATION_TABLE="_schoolsverse_migrations"

wrangler_d1() {
  npx --no-install wrangler d1 execute "$DB" --remote --yes "$@"
}

wrangler_d1 --json \
  --command "CREATE TABLE IF NOT EXISTS ${MIGRATION_TABLE} (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)" >/dev/null

has_table() {
  local table="$1"
  local out
  out="$(wrangler_d1 --json --command "SELECT name FROM sqlite_master WHERE type='table' AND name='${table}'" 2>/dev/null || echo '[]')"
  printf '%s' "$out" | grep -Fq "\"${table}\""
}

is_applied() {
  local name="$1"
  local out
  out="$(wrangler_d1 --json --command "SELECT name FROM ${MIGRATION_TABLE} WHERE name = '${name}'" 2>/dev/null || echo '[]')"
  printf '%s' "$out" | grep -Fq "\"${name}\""
}

record_migration() {
  local name="$1"
  wrangler_d1 --command "INSERT OR REPLACE INTO ${MIGRATION_TABLE} (name, applied_at) VALUES ('${name}', $(date +%s))" >/dev/null
}

# The tracking table was introduced after the initial schema and library
# migrations had already been applied to production. Baseline them so we do
# not try to re-run CREATE TABLE statements against existing tables.
if has_table "schools" && ! is_applied "0000_unique_corsair.sql"; then
  record_migration "0000_unique_corsair.sql"
  echo "Marked baseline migration 0000_unique_corsair.sql as applied."
fi
if has_table "library_requests" && has_table "library_fines" && ! is_applied "0001_library_requests_and_fines.sql"; then
  record_migration "0001_library_requests_and_fines.sql"
  echo "Marked baseline migration 0001_library_requests_and_fines.sql as applied."
fi

shopt -s nullglob
migration_files=(migrations/*.sql)
shopt -u nullglob
if [ ${#migration_files[@]} -eq 0 ]; then
  echo "No migration files found."
  exit 0
fi

for file in "${migration_files[@]}"; do
  name="$(basename "$file")"
  if is_applied "$name"; then
    echo "Migration ${name} already applied — skipping."
    continue
  fi
  echo "Applying migration ${name}..."
  wrangler_d1 --file="$file"
  record_migration "$name"
done

echo "All D1 migrations are up to date."
