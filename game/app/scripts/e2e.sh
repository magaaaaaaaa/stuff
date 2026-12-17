#!/usr/bin/env bash
# One command for the player e2e: database, migrations, seed, Next dev server and Playwright.
#   cd game/app && npm run test:e2e
# Uses a throwaway local PostgreSQL (database game_e2e). Override with E2E_DATABASE_URL to use another one.
set -euo pipefail
cd "$(dirname "$0")/.."

export DATABASE_URL="${E2E_DATABASE_URL:-postgres://game:game@localhost:5432/game_e2e}"
# Today (Astana, UTC+5) is day 1.
export LAUNCH_DATE="$(node -e 'console.log(new Date(Date.now()+5*3600e3).toISOString().slice(0,10))')"

if [ -z "${E2E_DATABASE_URL:-}" ] && ! pg_isready -q -h localhost -p 5432; then
  echo "starting local PostgreSQL"
  pg_ctlcluster 16 main start
  for _ in $(seq 1 30); do pg_isready -q -h localhost -p 5432 && break; sleep 1; done
fi
if [ -z "${E2E_DATABASE_URL:-}" ] && ! PGPASSWORD=game psql -h localhost -U game -d game_e2e -c 'select 1' >/dev/null 2>&1; then
  echo "creating role and database for the e2e"
  su postgres -c "psql -v ON_ERROR_STOP=0 -c \"create role game login password 'game' superuser\" -c 'create database game_e2e owner game'" >/dev/null
fi

npm run db:migrate
npx tsx scripts/seed-dev.ts
npx playwright test --trace off "$@"
