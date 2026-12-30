#!/usr/bin/env bash
# Applies new migrations to a local database that already holds data, as a deploy will.
# Usage: scripts/migrate-existing-data.sh <git ref with the migrations that are already deployed>
# It recreates the local database.
# FAILED_MIGRATION names one migration file that a deploy could not apply, so it may still change.
set -euo pipefail

base=$1
unused=${UNUSED_SERVICES:-studio,postgres-meta,storage-api,imgproxy,realtime,edge-runtime,logflare,vector,mailpit}

# A push that creates a branch reports zeros as the previous commit.
if [[ ! $base =~ ^0+$ ]] && ! git rev-parse --quiet --verify "$base^{commit}" >/dev/null; then
  echo "Unknown commit: $base"
  exit 1
fi

if ! git cat-file -e "$base:supabase/config.jsonc" 2>/dev/null; then
  echo "$base has no database, so there is no old data to migrate."
  npx supabase start -x "$unused" </dev/null
  exit
fi

# A deployed migration never runs again, so a change to it would silently not arrive.
changed=$(git diff --name-only --no-renames --diff-filter=MD "$base" -- supabase/migrations)
if [ -n "${FAILED_MIGRATION:-}" ]; then
  changed=$(grep -vxF "supabase/migrations/$FAILED_MIGRATION" <<<"$changed" || true)
fi
if [ -n "$changed" ]; then
  echo "These migrations are already deployed. Add a new one instead of changing them:"
  echo "$changed"
  exit 1
fi

old=$(mktemp -d)
trap 'rm -rf "$old"' EXIT
git archive "$base" supabase | tar -x -C "$old"
# The deployed database does not have it either.
if [ -n "${FAILED_MIGRATION:-}" ]; then rm -f "$old/supabase/migrations/$FAILED_MIGRATION"; fi

echo "Building the database of $base with its seed data"
npx supabase stop --no-backup </dev/null
npx supabase --workdir "$old" start -x "$unused" </dev/null
# Keeps the data. The restart applies the settings of the working copy.
npx supabase --workdir "$old" stop </dev/null

echo "Applying new migrations"
npx supabase start -x "$unused" </dev/null
npx supabase migration up </dev/null
