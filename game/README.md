# Daily rarity game (MVP)

Free Russian-language daily trivia: 7 questions, 25 seconds each, and the rarer your correct answer, the more points it scores.
Layout: `app/` (Next.js: player pages, API, editor), `sidecar/` (Python match-key service), `tools/` (drafting and Wikidata import, run outside production), `shared/` (vectors, schema, probes), `deploy/` (reverse-proxy examples).
Design: `../docs/superpowers/specs/2026-12-17-rarity-daily-mvp-design.md`.

![Question](docs/screenshots/question.png) ![Results](docs/screenshots/results.png)

## Run locally

Needs Node 22, Python 3.12 and PostgreSQL 16 or newer.

```bash
# 1. database
createdb game_dev          # or any empty database

# 2. match-key sidecar (only the editor needs it)
cd sidecar && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --port 8001 &

# 3. app
cd ../app && npm install
cp .env.example .env.local     # set DATABASE_URL, LAUNCH_DATE (today's date makes today day 1), secrets
npm run db:migrate
npm run seed:dev               # day 0 (practice) + today + the next 2 days, 7 questions each
npm run dev                    # http://localhost:3000
```

`seed:dev` refuses `NODE_ENV=production` and refuses any database whose name does not end in `_dev`, `_e2e` or `_test` unless you pass `--yes`.

## Run the tests

From `game/app` unless noted:

| What | Command |
|---|---|
| Unit and API tests (PGlite, no setup) | `npx vitest run` and `npx tsc --noEmit` |
| Player and editor e2e, one command | `npm run test:e2e` |
| Sidecar | `cd ../sidecar && .venv/bin/python -m pytest -q` |
| Tools | `cd ../tools && .venv/bin/python -m pytest -q` (create the venv from `requirements.txt` first) |
| Anti-exploit probes against the seeded DB | `npm run exploit-check` (needs `DATABASE_URL`, `LAUNCH_DATE`) |
| Load test | see below |

`npm run test:e2e` (`scripts/e2e.sh`) assumes a Debian-style PostgreSQL 16 and root: it starts it with `pg_ctlcluster 16 main start` and creates the role and database `game_e2e` through `su postgres`. On any other setup point it at your own database with `E2E_DATABASE_URL=postgres://user:pass@host/name_e2e npm run test:e2e` (the name must end in `_e2e`, `_dev` or `_test`, because the script seeds it). It also starts the sidecar from `sidecar/.venv` (creating it if needed), runs migrations, seeds, and runs Playwright against `next dev`. Playwright needs a Chromium: it uses `/opt/pw-browsers` if present, or set `E2E_CHROMIUM`. To test an already running server (for example the production build) set `E2E_BASE_URL`.

### Load test

Capacity target: 500 guesses/s for 60 s on one machine, p95 < 200 ms. It must run against the production build, not `next dev`.

```bash
cd app
export DATABASE_URL=postgres://user:pass@localhost/game_loadtest LAUNCH_DATE=$(date +%F) RECEIPT_SECRET=$(openssl rand -hex 16) IP_SALT=x
npm run db:migrate && npm run build
npm run loadtest -- --seed-only    # a 4,500-key synthetic question in slot 0 of today, dev questions elsewhere
npm start &                        # same env; seed first, the server caches the day
npm run loadtest -- --no-seed      # prints p50/p95/p99, rps, error counts, then PASS or FAIL (exit 1)
```

2,000 synthetic runs with pre-signed open tokens, distinct `X-Forwarded-For` per device, and a fixed 5% of the traffic from two abusive devices whose 429s are expected. Anything else non-2xx fails the run.

## Deploy with Docker Compose

```bash
cd game
cp .env.example .env     # fill in every value; generate secrets with: openssl rand -hex 32
docker compose up --build -d
curl -k https://localhost/api/day   # or https://$SITE_ADDRESS/api/day
```

Services: `proxy` (Caddy on ports 80/443, the only public entry; set `SITE_ADDRESS` to your domain), `app` (port 3000 inside the network only, runs migrations on start, then the standalone Next.js server), `sidecar` (internal only), `db` (postgres:17 with the `dbdata` volume). The app port is deliberately not published: reaching it directly would let anyone spoof `X-Forwarded-For`. `POSTGRES_PASSWORD` goes into a URL, so use hex.

> Status of this setup: the Dockerfiles and compose file were written but **not built or run** in the environment the MVP was developed in (no Docker daemon). What was verified instead: `next build`, then the standalone output laid out exactly as the image lays it out (`app/server.js`, `static`, `drizzle`, the bundled `migrate.cjs`, `shared/probes.ru.txt`) and started through `docker-entrypoint.sh` against PostgreSQL 16 and a uvicorn sidecar, with an editor import and approve and a full player round working. Run `docker compose up --build` once and the checks above before launch.

## Production notes

- **Reverse proxy.** It must overwrite `X-Forwarded-For` with the real client address (not append to it) and cap the request body size: 64 KB for player routes, 6 MB for `/api/editor/*` only (Import, Save, Approve and Test send whole answer lists, which pass 64 KB at roughly 600 answers; the app's own editor limit is 5,000,000 characters). The per-IP rate limits trust the first entry of that header, so a proxy that passes a client-supplied value lets anyone dodge them. The compose file already does this with Caddy (`deploy/Caddyfile`); `deploy/nginx.conf.example` is the nginx equivalent. If you run the app without compose, bind it to 127.0.0.1 behind the proxy.
- **Secrets.** Use long random values for `EDITOR_PASSWORD`, `RECEIPT_SECRET` and `IP_SALT`: `openssl rand -hex 32`. In production (`NODE_ENV=production`, which the image sets) the app refuses to start, with a message naming each problem, when `RECEIPT_SECRET`, `IP_SALT` or `EDITOR_PASSWORD` is missing, starts with `change-me` (the `.env.example` placeholders) or is shorter than 24 characters, or when `DATABASE_URL` or `LAUNCH_DATE` is missing or invalid. With no `EDITOR_PASSWORD` the editor login always fails. Changing `RECEIPT_SECRET` invalidates receipts and open tokens in flight.
- **Share link.** Set `BRAND_URL` (public address of the game) in `.env`: it is the link in every share text. Unset, the share text carries the placeholder `https://example.invalid` from `src/brand/brand.ts`. It is part of the launch checklist, with the privacy page below.
- **Privacy page.** `/privacy` has a placeholder for the operator's name and contact in `src/brand/brand.ts` (`t.privacy.operatorPlaceholder`). Fill it in before launch.
- **Drafting tools** (`tools/draft.py`, `tools/wikidata_import.py`) are not part of the deployment: run them on a workstation and upload the JSON in the editor. Real Wikidata imports need `query.wikidata.org` and `wikimedia.org` reachable.
- **Answer-list expansion and packs.** `draft.py --idea ... --expand N` (default 2, 0 to 5, 0 disables) follows up in the same conversation asking for more answers not yet listed (no minimum; an empty reply is fine, and only certain, strictly fitting, non-variant answers are requested, at most 80 per turn), dedupes them (lowercase, ё=е, no punctuation, against canonical text and aliases), demotes any new `gem` to `rare`, and stops early when a turn adds fewer than 5. Every turn that adds answers is followed by a verify call (fresh conversation) that names the new answers which do not strictly satisfy the question; those are dropped, and if the verify call fails the turn's additions are discarded and expansion ends. The question text keeps the idea verbatim (the model may only append a «(...)» clarifier).
- `python tools/pack.py IDEAS.tsv OUT_DIR [--jobs 4] [--expand 2]` drafts many ideas from lines `type<TAB>idea[<TAB>expand]` (`#` and blank lines skipped; the optional third column, 0..5, overrides `--expand` for that idea, 0 for closed sets, and changing it redrafts on resume) into `OUT_DIR/drafts/NNN.json`, skipping files that already exist (so a rerun resumes and retries only the failed ones), and merges them into `OUT_DIR/pack.json` for the editor import. It prints a summary table and exits 1 if any idea failed.
- **Restarts.** Pick counts are written every 5 s and on SIGTERM/SIGINT (the image sets `NEXT_MANUAL_SIG_HANDLE=true` so the app flushes before exiting). Everything else held in memory is lost on a restart or deploy: the per-question answer locks and first deadlines (so a question that was opened but not answered is reopened with a fresh 25 s clock) and the rate-limit windows. Deploy at a quiet hour, and not inside the 30 minutes after the daily reset.
- **Editor login lock.** Failed logins are limited to 10 a minute per address, plus a global ceiling of 200 failures per 10 minutes that makes every login return 429 until the window ends.
- **Not covered by the MVP:** Redis and more than one app instance (counters and caches are in process memory).

## Editor workflow

1. Open `/editor` and log in with `EDITOR_PASSWORD`.
2. Import a draft (from `tools/`) on the import page; questions arrive as drafts.
3. Open a draft: fix answers and levels, pick exactly one gem with a note, and use the test box to try guesses.
4. Approve: match keys are built by the sidecar, and the anti-exploit probes and key collisions must be resolved first.
5. Put approved questions into the calendar: 7 per day, mixed types.
6. Check the inbox for player reports and suggestions.
