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

# The editor e2e needs the real match-key sidecar and a password.
export EDITOR_PASSWORD="${EDITOR_PASSWORD:-e2e-editor-password}"
SIDECAR_PORT="${SIDECAR_PORT:-8001}"
export SIDECAR_URL="${SIDECAR_URL:-http://localhost:${SIDECAR_PORT}}"
SIDECAR_DIR="$(cd ../sidecar && pwd)"
if [ ! -x "$SIDECAR_DIR/.venv/bin/uvicorn" ]; then
  echo "creating the sidecar virtualenv"
  python3 -m venv "$SIDECAR_DIR/.venv"
  "$SIDECAR_DIR/.venv/bin/pip" install -q -r "$SIDECAR_DIR/requirements.txt"
fi
(cd "$SIDECAR_DIR" && exec .venv/bin/uvicorn app.main:app --port "$SIDECAR_PORT" --log-level warning) &
SIDECAR_PID=$!
trap 'kill "$SIDECAR_PID" 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do curl -sf "$SIDECAR_URL/health" >/dev/null && break; sleep 0.5; done
curl -sf "$SIDECAR_URL/health" >/dev/null || { echo "sidecar did not start" >&2; exit 1; }

npm run db:migrate
npx tsx scripts/seed-dev.ts
npx playwright test --trace off "$@"
