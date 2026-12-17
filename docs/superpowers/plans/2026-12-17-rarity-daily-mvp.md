# Rarity Daily MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the free Russian-language daily rarity game (7 questions, 25 s each, rarer correct answers score more). It includes the results screen, local logbook, the practice round, and the editor/content pipeline that turns AI drafts into approved, scheduled rounds.

**Architecture:**
- **One Next.js TypeScript app** holds the player pages, the JSON API and the password-protected editor, backed by Postgres through Drizzle.
- **Russian word forms are expanded ahead of time** by a small Python (pymorphy3) sidecar. The editor calls it while editing and at approval, and the expanded forms are stored as per-answer match keys.
- **At play time** the server only normalises the guess, looks it up and runs a typo check in TypeScript.
- **AI drafting and Wikidata imports** are Python command-line tools run outside production. They write draft JSON that the editor uploads.

**Tech Stack:**
- Next.js (current stable, App Router, `output: "standalone"`), TypeScript, Vitest, Drizzle ORM
- `postgres` (postgres-js) in production and `@electric-sql/pglite` in tests
- `zod`, `ajv`, `autocannon`
- Python 3.12: FastAPI, uvicorn, pymorphy3 (+ pymorphy3-dicts-ru), pytest, httpx, jsonschema
- Docker Compose

**Spec:** `docs/superpowers/specs/2026-12-17-rarity-daily-mvp-design.md` (read it before any task). Background: `reports/Krillion game mechanics teardown.md`.

## Global Constraints

- All player-facing text is Russian and lives only in `game/app/src/brand/brand.ts`. No other file hard-codes player-facing copy.
- Nothing may imitate Krillion: no ocean/depth/krill/fish, none of its level names, question texts or answers.
- Levels and points: `obvious` 10, `solid` 30, `rare` 60, `deep` 85, `gem` 100. Exactly five levels; there is no 15-point level.
- Exactly one `gem` per question, with a non-empty note. A day has exactly 7 questions, so the total is 0–700.
- Rank bands for the total: 0–150, 151–250, 251–350, 351–449, 450+.
- Timing: 3 s preview, then a 25 s answer clock. The server accepts guesses up to the deadline plus 1.5 s.
- The day changes at 00:00 UTC+5 (Astana, fixed offset, no DST). Day 1 is `LAUNCH_DATE` (env, `YYYY-MM-DD`). Practice is day `0`.
- Results thresholds: percentile and chart need ≥50 counted finishes that day. The chart has 20 buckets of 35 points.
- Streak unlock thresholds: 5, 14, 30, 60, 100, 150.
- Typo limits (counted in letters, spaces excluded):
  - 1–4 letters: 0 typos; 5–8: 1; 9+: 2
  - targets at `deep`/`gem`: at most 1 typo, and none if the target key is ≤6 letters
  - a correction must point to a unique answer
- No personal data is stored: no names, emails or phones. IPs only ever as salted hashes, and only in memory. The device ID is a random UUID kept in `localStorage`.
- Answer lists and counts are served only after that device has finished that day.
- Capacity: 500 guesses/s for 60 s on one machine, p95 < 200 ms, 0 errors.
- No politics in any seed, fixture or example content.

## Review Focus

1. **Normalisation drift.** If Python key-building and the TypeScript runtime normalise a string differently (ё, «», hyphens, apostrophes, NFC), correct answers never match. Both sides are tested against one shared vector file (Tasks 2 and 3).
2. **Two answers sharing a key.** For example "вашингтон" as both a city and a state. Exact collisions resolve to the lower-points answer at runtime, and approval blocks until the editor resolves them (Tasks 4 and 10).
3. **A run that straddles midnight.** The day comes from the open token, not the clock at guess time. A finish for day D is accepted up to 30 min after D's reset (Task 7).
4. **Refreshing or reopening a question to reset its clock.** The first open of `(runId, q)` fixes the deadline; later opens return the same deadline (Tasks 6 and 7).
5. **Garbage input.** Empty or whitespace, emoji, input over 80 characters, mixed Latin/Cyrillic ("Moskва"). These are rejected cleanly with no 500 error (Tasks 4 and 7).

## File Map

```
game/
  shared/normalize-vectors.json   # {in,out}[] used by TS and Python tests
  shared/draft.schema.json        # JSON Schema of draft files (tools → editor import)
  shared/probes.ru.txt            # exploit-check probes (names, common words, random strings)
  docker-compose.yml
  app/                            # Next.js
    src/brand/brand.ts            # all copy, names, emoji, colours (placeholders)
    src/lib/scoring.ts  src/lib/day.ts
    src/lib/match/{normalize,translit,distance,matcher,exploit}.ts
    src/lib/receipts.ts
    src/db/{schema,client}.ts  src/db/testdb.ts
    src/server/{daycache,counters,stats,sidecar}.ts
    src/server/editor/{import,approve,mix,versions}.ts
    src/app/api/{day,open,guess,finish,reveal,report,suggest,rate}/route.ts
    src/app/api/editor/**/route.ts
    src/app/(player)/{page,play/page,practice/page,privacy/page}.tsx
    src/app/editor/**/page.tsx  src/middleware.ts
    src/client/{device,runState,history,share,settings}.ts
    src/components/*.tsx
    scripts/{exploit-check,loadtest,seed-dev}.ts
    Dockerfile
  sidecar/app/{normalize,forms,main}.py  sidecar/tests/  sidecar/Dockerfile
  tools/{draft,wikidata_import,draft_schema}.py  tools/tests/
```

Run TS tests with `cd game/app && npx vitest run <path>`. Run Python tests with `cd game/sidecar && python -m pytest -q` or `cd game/tools && python -m pytest -q`.

---

### Task 1: App scaffold, brand file, scoring and day maths

**Files:**
- Create: `game/app/` via `npx create-next-app@latest app --ts --app --src-dir --eslint --no-tailwind --import-alias "@/*"` run inside `game/`. Set `output: "standalone"` in `next.config.ts`. Add Vitest (`vitest.config.ts`, node environment, `@` alias).
- Create: `game/app/src/brand/brand.ts`, `game/app/src/lib/scoring.ts`, `game/app/src/lib/day.ts`
- Test: `game/app/src/lib/scoring.test.ts`, `game/app/src/lib/day.test.ts`

**Interfaces:**
- Produces:
  - `type Level = "obvious"|"solid"|"rare"|"deep"|"gem"`
  - `LEVEL_POINTS: Record<Level, number>`
  - `LEVELS: Level[]` (ascending)
  - `MAX_TOTAL = 700`
  - `rankBand(total: number): 0|1|2|3|4`
  - `type QuestionType = "filter"|"property"|"wordplay"|"category"|"specialist"`
  - `DAY_OFFSET_MS = 5*3600_000`
  - `dayNumber(now: Date, launchDate: string): number` (≥1 on/after launch)
  - `dayResetAt(day: number, launchDate: string): Date` (the start of the next day)
  - `brand` object with these fields:
    - `name`, `url`, `levelNames: Record<Level,string>`, `levelEmoji: Record<Level,string>`, `missEmoji`
    - `rankNames: string[5]`, `rankVerdicts: string[5]`, `unlockNames: string[6]`, `levelColors`, `levelColorsColorblind`
    - `t: {...}`, all UI strings in Russian
  - Placeholders: name «Редкость», level names from spec §5.1.

- [ ] **Step 1: Write the failing tests**

```ts
// scoring.test.ts
expect(LEVEL_POINTS).toEqual({ obvious: 10, solid: 30, rare: 60, deep: 85, gem: 100 });
expect([0,150,151,250,251,350,351,449,450,700].map(rankBand)).toEqual([0,0,1,1,2,2,3,3,4,4]);
// day.test.ts  (LAUNCH = "2027-02-01")
expect(dayNumber(new Date("2027-01-31T19:00:00Z"), LAUNCH)).toBe(1);   // 00:00 Astana Feb 1
expect(dayNumber(new Date("2027-01-31T18:59:59Z"), LAUNCH)).toBe(0);   // before launch
expect(dayNumber(new Date("2027-02-02T18:59:59Z"), LAUNCH)).toBe(2);
expect(dayResetAt(1, LAUNCH).toISOString()).toBe("2027-02-01T19:00:00.000Z");
```

- [ ] **Step 2: Run them to see them fail.** Run `npx vitest run src/lib`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement `scoring.ts`, `day.ts` and `brand.ts`.** Use fixed-offset arithmetic, not `Intl` time zones, so the ICU tzdata version can't matter.
- [ ] **Step 4: Run the tests.** Run `npx vitest run src/lib`. Expected: PASS.
- [ ] **Step 5: Commit.** Run `git add game/app && git commit -m "game: scaffold app, brand placeholders, scoring and day maths"`.

### Task 2: Normalisation, transliteration and keyboard-layout swap (TS)

**Files:**
- Create: `game/shared/normalize-vectors.json` (≥30 cases covering each rule below), `game/app/src/lib/match/normalize.ts`, `game/app/src/lib/match/translit.ts`
- Test: `game/app/src/lib/match/normalize.test.ts`, `translit.test.ts`

**Interfaces:**
- Produces:
  - `normalize(s: string): string`. Rules:
    1. NFC, then lowercase
    2. `ё`→`е`
    3. delete `«»"'„“”‚‘’`` ` ``.,!?:;()[]{}…`
    4. turn `-‐‑‒–—_/` into a space
    5. collapse whitespace and trim
  - `hasLatin(s: string): boolean`
  - `latinToCyrillic(s: string): string`: multi-letter first (`shch`→щ, `sch`→щ, `sh`→ш, `ch`→ч, `zh`→ж, `kh`→х, `ts`→ц, `ya`→я, `yu`→ю, `yo`→е, `ye`→е), then single letters (`y`→ы, `j`→й, `x`→кс, `w`→в, `q`→к, `c`→к, `h`→х)
  - `layoutSwap(s: string): string`: QWERTY key positions to ЙЦУКЕН, including `[`→х, `]`→ъ, `;`→ж, `'`→э, `,`→б, `.`→ю, `` ` ``→е
  - `letterCount(s: string): number` (characters excluding spaces)

- [ ] **Step 1: Write the failing tests.** They iterate the shared vectors, plus:

```ts
expect(normalize("  Санкт—Петербург ")).toBe("санкт петербург");
expect(normalize("«Ёжик в тумане»")).toBe("ежик в тумане");
expect(layoutSwap("ghbdtn")).toBe("привет");
expect(layoutSwap("vjcrdf")).toBe("москва");
expect(latinToCyrillic("moskva")).toBe("москва");
expect(latinToCyrillic("shchuka")).toBe("щука");
expect(hasLatin("Moskва")).toBe(true);
```

- [ ] **Step 2: Run to see them fail.** Run `npx vitest run src/lib/match`. Expected: FAIL.
- [ ] **Step 3: Implement both files.** Keep the vector file the single source of truth, so add new cases there rather than inline.
- [ ] **Step 4: Run to see them pass.** Run `npx vitest run src/lib/match`. Expected: PASS.
- [ ] **Step 5: Commit.** Run `git add game/shared game/app/src/lib/match && git commit -m "game: normalisation, transliteration, layout swap"`.

### Task 3: Python sidecar — matching normaliser and word-form expansion

**Files:**
- Create: `game/sidecar/{requirements.txt,Dockerfile}`, `game/sidecar/app/normalize.py`, `game/sidecar/app/forms.py`, `game/sidecar/app/main.py`
- Test: `game/sidecar/tests/test_normalize.py`, `test_forms.py`, `test_api.py`

**Interfaces:**
- Consumes: `game/shared/normalize-vectors.json` (Task 2)
- Produces:
  - `normalize(s: str) -> str`, identical to the TS version on every vector
  - `expand(text: str, surname_alone: bool = False, cap: int = 200) -> list[str]`, normalised and de-duplicated, always including `normalize(text)`
  - HTTP API:
    - `POST /keys` takes `{"answers":[{"id":int,"text":str,"aliases":[str],"surnameAlone":bool}]}` and returns `{"keys":{"<id>":[str]}, "collisions":[{"key":str,"ids":[int,int]}]}`
    - `GET /health` returns `{"ok":true}`
- Expansion rules:
  - **One word:** all forms of every pymorphy3 parse's lexeme.
  - **Several words:** for each of the 6 cases × {sing, plur}, inflect every token that pymorphy3 can inflect to that case/number and keep the others unchanged. That gives agreed phrases, not a cartesian product.
  - **`surname_alone`:** also add the forms of the last token.
  - Tokens with Latin letters or digits stay as they are.

- [ ] **Step 1: Write the failing tests.**

```python
def test_vectors_match_ts(): # every case in ../shared/normalize-vectors.json
    assert normalize(case["in"]) == case["out"]
def test_single_word_forms(): assert {"каперсы","каперсов","каперсами"} <= set(expand("каперсы"))
def test_phrase_agreement():
    ks = set(expand("Северная Дакота")); assert "северной дакоты" in ks and "северная дакоты" not in ks
def test_surname_alone(): assert "пугачевой" in expand("Алла Пугачёва", surname_alone=True)
def test_cap(): assert len(expand("очень длинное название из многих разных слов", cap=50)) <= 50
def test_api_collisions(client):  # ids 1 "Вашингтон" (city) and 2 "Вашингтон" (state)
    r = client.post("/keys", json={...}).json(); assert {"key":"вашингтон","ids":[1,2]} in r["collisions"]
```

- [ ] **Step 2: Run to see them fail.** Run `cd game/sidecar && pip install -r requirements.txt && python -m pytest -q`. Expected: FAIL.
- [ ] **Step 3: Implement.** Create one `MorphAnalyzer` per process. The Dockerfile uses `python:3.12-slim`, runs `uvicorn app.main:app --port 8001`, and listens on the internal network only.
- [ ] **Step 4: Run to see them pass.** Run `python -m pytest -q`. Expected: all pass.
- [ ] **Step 5: Commit.** Run `git add game/sidecar && git commit -m "game: pymorphy3 sidecar for match keys"`.

### Task 4: The matcher (TS)

**Files:**
- Create: `game/app/src/lib/match/distance.ts`, `game/app/src/lib/match/matcher.ts`
- Test: `game/app/src/lib/match/matcher.test.ts`

**Interfaces:**
- Consumes: Task 1 `Level`, `LEVEL_POINTS`; Task 2 `normalize`, `hasLatin`, `latinToCyrillic`, `layoutSwap`, `letterCount`
- Produces:
  - `damerauLevenshtein(a: string, b: string, max: number): number` (returns `max+1` early once it exceeds `max`)
  - `type AnswerInfo = { id: number; canonical: string; level: Level }`
  - `type QuestionIndex`, opaque
  - `buildIndex(answers: AnswerInfo[], keys: Record<number, string[]>): QuestionIndex`
  - `type MatchResult = { kind: "exact"; answer: AnswerInfo } | { kind: "correction"; answer: AnswerInfo } | { kind: "reject" }`
  - `match(index: QuestionIndex, guess: string): MatchResult`
  - `MAX_GUESS_CHARS = 80`
- Algorithm:
  1. Inputs over 80 characters, or empty after normalising, are rejected.
  2. Candidates are the normalised guess, plus `latinToCyrillic` and `layoutSwap` of it when `hasLatin`.
  3. Exact lookup over the candidates. When a key maps to several answers, take the lowest-points one.
  4. Otherwise run the typo pass over all keys. Allowed distance comes from `letterCount(guess)`, capped by the target rule. Pick the minimum distance; it is a correction only if exactly one answer id sits at that minimum. Bucket keys by `letterCount` so only lengths within ±2 are compared.

- [ ] **Step 1: Write the failing tests.** The fixture is a states question: Калифорния obvious, Делавэр rare, Мэн deep, Северная Дакота deep, Айова deep, Огайо solid, Юта deep, Гавайи gem. Keys are hand-written forms.

```ts
expect(match(idx, "калифорнии")).toMatchObject({ kind: "exact", answer: { canonical: "Калифорния" } });
expect(match(idx, "Калифорня").kind).toBe("correction");            // 9 letters → 1 typo ok
expect(match(idx, "Мен").kind).toBe("reject");                       // ≤4 letters → no typos
expect(match(idx, "Делавер").kind).toBe("correction");               // rare, 7 letters, 1 typo
expect(match(idx, "Гаваи").kind).toBe("reject");                     // gem key ≤6 letters → none
expect(match(idx, "Северная Дакоат").kind).toBe("correction");       // deep, 1 transposition
expect(match(idx, "Северня Дакоат").kind).toBe("reject");            // deep → max 1 typo
expect(match(idx, "jhtujy").kind).toBe("reject");                    // layout swap of "орегон", not listed
expect(match(idx, "kalifornia").kind).toBe("correction");          // translit → "калифорниа", 1 typo from "калифорния"
expect(match(idx, "rfkbajhybz")).toMatchObject({ kind: "exact" });  // layout swap → "калифорния"
expect(match(idx, "x".repeat(81)).kind).toBe("reject");
expect(match(idx, "   ").kind).toBe("reject");
expect(match(idx, "🙂").kind).toBe("reject");
// ambiguity: answers "Айова" and "Аймова"(test-only) both at distance 1 from "Аюова" → reject
// collision: key "вашингтон" on solid id 9 and deep id 10 → exact returns id 9
```

- [ ] **Step 2: Run to see them fail.** Run `npx vitest run src/lib/match/matcher.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `distance.ts` and `matcher.ts` as specified above.**
- [ ] **Step 4: Run to see them pass.** Expected: PASS.
- [ ] **Step 5: Commit.** Run `git commit -m "game: answer matcher with typo rules"` on the new files.

### Task 5: Database schema, client and test database

**Files:**
- Create: `game/app/src/db/schema.ts`, `game/app/src/db/client.ts`, `game/app/src/db/testdb.ts`, `game/app/drizzle.config.ts`, migrations under `game/app/drizzle/`
- Test: `game/app/src/db/schema.test.ts`

**Interfaces:**
- Produces Drizzle tables (snake_case in SQL):
  - `questions(id serial pk, text, type, limit_text, source_notes, status enum('draft','review','approved'), current_version_id int null, created_at)`
  - `question_versions(id serial pk, question_id fk, version int, approved_at timestamptz null)`
  - `answers(id serial pk, version_id fk, canonical, aliases text[], level, gem_note null, surname_alone bool default false, keys text[] default '{}')`
  - `day_slots(day int, slot int 0..6, version_id fk, pk(day,slot))`
  - `finished_runs(day, device_id uuid, run_id uuid, total int, per_q int[], answer_ids int[], created_at, unique(day, device_id))`
  - `pick_counts(day, answer_id, count bigint, pk(day,answer_id))`
  - `reports(id, day, slot, version_id, typed, status default 'new', created_at)`
  - `suggestions(id, text, status default 'new', created_at)`
  - `ratings(day, device_id, stars smallint check 1..5, pk(day,device_id))`
  - `practice_guesses(id, version_id, typed, answer_id null, created_at)`
- Helpers:
  - `db` from `client.ts`, using postgres-js with `DATABASE_URL`
  - `makeTestDb(): Promise<{ db, close }>` from `testdb.ts`, which runs PGlite and applies the migrations
  - `seedDay(db, day: number, questions: SeedQuestion[]): Promise<number[]>`, which returns version ids. `SeedQuestion = { text; type: QuestionType; answers: { canonical; level; keys: string[]; gemNote?: string }[] }`. Later tasks use it for fixtures.

- [ ] **Step 1: Write the failing test.** `makeTestDb()` → `seedDay(db, 1, sevenQuestions)` → `select count(*) from day_slots where day=1` equals 7. Inserting the same `(day, device_id)` into `finished_runs` twice with `onConflictDoNothing` leaves 1 row.
- [ ] **Step 2: Run to see it fail.** Run `npx vitest run src/db`. Expected: FAIL.
- [ ] **Step 3: Implement the schema, generate the migration with `npx drizzle-kit generate`, then write `testdb.ts` and `seedDay`.**
- [ ] **Step 4: Run to see it pass.** Expected: PASS.
- [ ] **Step 5: Commit.** Run `git commit -m "game: database schema and test harness"`.

### Task 6: Receipts, day cache, counters, rate limits, stats

**Files:**
- Create: `game/app/src/lib/receipts.ts`, `game/app/src/server/daycache.ts`, `game/app/src/server/counters.ts`, `game/app/src/server/stats.ts`, `game/app/src/instrumentation.ts`
- Test: matching `*.test.ts` next to each file

**Interfaces:**
- Consumes: Task 4 `buildIndex`, `QuestionIndex`, `AnswerInfo`; Task 5 `db`, tables, `makeTestDb`, `seedDay`
- Produces:
  - Receipts (HMAC-SHA256 with `RECEIPT_SECRET`; the token is `base64url(json).base64url(mac)`):
    - `type Receipt = { day: number; runId: string; q: number; answerId: number | null; points: number }`
    - `signReceipt(r: Receipt): string`
    - `verifyReceipt(t: string): Receipt | null`
    - `type OpenToken = { day: number; runId: string; deviceId: string; q: number; deadline: number }`
    - `signOpen(o: OpenToken): string`
    - `verifyOpen(t: string): OpenToken | null`
  - Day cache (memoised per day; `invalidateDay` is called by the editor):
    - `type DayQuestion = { slot: number; versionId: number; text: string; type: QuestionType; answers: AnswerInfo[]; index: QuestionIndex }`
    - `getDay(day: number): Promise<DayQuestion[] | null>`
    - `invalidateDay(day: number): void`
  - Counters (`startFlusher()` is called once from `instrumentation.ts`):
    - `incPick(day: number, answerId: number): void`
    - `flushCounters(): Promise<void>`, which upserts `pick_counts` and adds to them
    - `startFlusher(ms = 5000): void`
    - `rateLimit(key: string, max: number, windowMs: number): boolean`, a fixed-window counter in memory
    - `firstDeadline(runId: string, q: number, proposed: number): number`, which keeps the first value for 2 h
    - `ipKey(ip: string): string`, a salted SHA-256 with `IP_SALT`
  - Stats (cached 30 s per day):
    - `type DayStats = { n: number; buckets: number[] }` (20 buckets of 35; a score of 700 goes in the last one)
    - `getDayStats(day: number): Promise<DayStats>`
    - `betterThan(s: DayStats, score: number): number | null`, the percentage of scores strictly lower, rounded down, or `null` when `n < 50`
    - `pickCounts(day: number, answerIds: number[]): Promise<Record<number, number>>`

- [ ] **Step 1: Write the failing tests.**

```ts
expect(verifyReceipt(signReceipt(r))).toEqual(r);
expect(verifyReceipt(signReceipt(r).replace(/.$/, "x"))).toBeNull();
expect(firstDeadline("run", 2, 1000)).toBe(1000); expect(firstDeadline("run", 2, 9999)).toBe(1000);
expect([...Array(5)].map(() => rateLimit("k", 3, 1000))).toEqual([true, true, true, false, false]);
expect(betterThan({ n: 49, buckets }, 300)).toBeNull();
// 100 runs: 50 at 100, 50 at 400 → betterThan(…, 400) === 50; buckets[2]===50 and buckets[11]===50
// incPick×3 then flushCounters → pick_counts.count === 3; another incPick+flush → 4
// getDay(1) after seedDay → 7 items in slot order; getDay(99) → null
```

- [ ] **Step 2: Run to see them fail.** Run `npx vitest run src/lib/receipts.test.ts src/server`. Expected: FAIL.
- [ ] **Step 3: Implement.** Keep all mutable state in module-level `Map`s. Prune `firstDeadline` and `rateLimit` entries on access when expired.
- [ ] **Step 4: Run to see them pass.** Expected: PASS.
- [ ] **Step 5: Commit.** Run `git commit -m "game: receipts, day cache, counters, stats"`.

### Task 7: Player API

**Files:**
- Create: `game/app/src/app/api/{day,open,guess,finish,reveal,report,suggest,rate}/route.ts`, `game/app/src/server/api.ts` (shared zod schemas and the `json(status, body)` helper)
- Test: `game/app/src/app/api/player.test.ts` (calls the route handlers directly against `makeTestDb`, with `vi.useFakeTimers()` for the clock)

**Interfaces:**
- Consumes: Tasks 1, 4, 5, 6
- Produces these JSON contracts (all `POST` except where noted; `deviceId` and `runId` are UUIDs; the client reads `brand.t` for messages):
  - `GET /api/day` → `{ day, resetAt }`. Day `0` (practice) is always available.
  - `POST /api/open {day, runId, deviceId, q}` → `{ text, slot: q, deadline, openToken }`. It returns `409 {error:"day_over"}` unless `day` is `0` or today, or yesterday within 30 min after the reset. The deadline is `firstDeadline(runId, q, now + 3000 + 25000)`.
  - `POST /api/guess {openToken, deviceId, text, allowCorrection, confirm?, final?}` returns one of:
    - `{status:"accepted", canonical, level, points, receipt}` for an exact match; for a correction when `!allowCorrection || confirm || final`
    - `{status:"suggest", canonical}` for a correction otherwise
    - `{status:"rejected"}` for a reject when not `final`
    - `{status:"closed", receipt}` for a `final` reject or empty box, with a 0-point receipt
    - Past `deadline + 1500` every call returns `closed` with 0 points.
    - Rate limits: 10 per second per device and 30 per second per `ipKey`. Over the limit returns `429`.
    - Day 0 inserts a `practice_guesses` row.
  - `POST /api/finish {day, runId, deviceId, receipts: string[7]}` → `{ total, perQ, counted, stats: { n, buckets, betterThan }, picks: { slot, answerId, count }[] }`.
    - It requires 7 valid receipts for that day and run, slots 0–6, each slot at most once; otherwise `400`.
    - It inserts into `finished_runs` with `onConflictDoNothing`, and `counted` is true when the insert happened. `incPick` runs only when counted.
    - The finish window follows the same 30-minute rule as `/open`.
  - `GET /api/reveal?day&deviceId&slot&level?&page?` → `{ answers: {canonical, level, note, count}[], total }`. It requires a `finished_runs` row for `(day, deviceId)`, otherwise `403`. Sort: gem, then descending points, then canonical with `localeCompare("ru")`. 100 answers per page.
  - `POST /api/report {day, slot, deviceId, typed}`, `POST /api/suggest {text ≤ 300 chars}` and `POST /api/rate {day, deviceId, stars 1–5}` each return `{ok:true}`. `rate` upserts.

- [ ] **Step 1: Write the failing tests.** Seed day 1 with seven questions that include the Task 4 states question.

```ts
// happy path: open q0..q6, guess one exact per question, finish → total equals sum of LEVEL_POINTS, counted true
// "Калифорня" with allowCorrection:true → suggest; same with confirm:true → accepted
// "Калифорня" with allowCorrection:false → accepted
// final:true with "" → closed, receipt points 0
// guess at deadline+1501 ms → closed 0 points; at deadline+1499 → accepted
// reopening q0 after 10 s returns the original deadline (Review Focus 4)
// open day 1 at 2027-02-01T19:20Z (20 min after reset) → 200; at 19:31Z → 409 (Review Focus 3)
// finish twice from same deviceId → second counted:false, pick_counts unchanged
// finish with a receipt from another runId → 400; with 6 receipts → 400
// reveal before finish → 403; after → gem first; text of 81 chars → rejected, not 500 (Review Focus 5)
// 11 guesses in one second from one device → 11th is 429
// open/guess responses never contain the field "answers" or any canonical before acceptance
```

- [ ] **Step 2: Run to see them fail.** Run `npx vitest run src/app/api`. Expected: FAIL.
- [ ] **Step 3: Implement the routes.** Validate every body with zod. Read the IP from `x-forwarded-for` (first hop), falling back to `"local"`.
- [ ] **Step 4: Run to see them pass.** Expected: PASS.
- [ ] **Step 5: Commit.** Run `git commit -m "game: player API"`.

### Task 8: Player client: home, play flow, run persistence, settings

**Files:**
- Create: `game/app/src/client/{device,runState,settings}.ts`, `game/app/src/app/(player)/page.tsx`, `play/page.tsx`, `practice/page.tsx`, `game/app/src/components/{QuestionRound,LevelLadder,Countdown,HowToPlay,SettingsPanel}.tsx`, `game/app/src/app/globals.css` (CSS variables from `brand`)
- Test: `game/app/src/client/runState.test.ts`; e2e `game/app/e2e/play.spec.ts` (Playwright, Chromium preinstalled; run with `--trace off`)

**Interfaces:**
- Consumes: Task 7 API contracts; `brand`
- Produces:
  - `getDeviceId(): string`
  - `type QResult = { slot: number; canonical: string | null; level: Level | null; points: number }`
  - `type RunState = { day; runId; slot; phase: "preview"|"answer"|"scored"|"done"; deadline?: number; openToken?: string; results: QResult[]; receipts: string[] }`
  - `loadRun(day): RunState | null` and `saveRun(s: RunState): void` (key `run:<day>`)
  - `type Settings = { corrections: boolean; reduceMotion: boolean; colorblind: boolean; clearOnReject: boolean }`, defaults `{true, false, false, false}`, with `loadSettings()` and `saveSettings()`
- Behaviour (spec §5.1):
  - Preview and answer phases are driven by the server deadline: the preview lasts until `deadline - 25000`.
  - A rejected guess shows `brand.t.rejected` and, if `clearOnReject`, clears the box.
  - `suggest` shows `brand.t.didYouMean(canonical)`, and Enter sends `confirm:true`.
  - At 0 the client sends `final:true` with the box content.
  - "Далее" advances; after slot 6 it calls `/finish` and goes to results (Task 9).
  - A reload restores the phase and the same deadline.
  - `HowToPlay` shows once (flag in `localStorage`).
  - `/practice` uses day 0 and the same component.

- [ ] **Step 1: Write the failing tests.**

```ts
// runState.test.ts (jsdom env)
saveRun(s); expect(loadRun(s.day)).toEqual(s); expect(loadRun(s.day + 1)).toBeNull();
expect(getDeviceId()).toBe(getDeviceId());
// e2e play.spec.ts against `next dev` with a seeded test DB (scripts/seed-dev.ts from Task 14 stub: create it here with 7 fixed questions)
// - answers 7 questions with known answers → lands on /play results with total shown
// - reload during question 3 → still question 3, clock not reset
// - typo shows the "did you mean" text; Enter accepts
```

- [ ] **Step 2: Run to see them fail.** Run `npx vitest run src/client && npx playwright test e2e/play.spec.ts --trace off`. Expected: FAIL.
- [ ] **Step 3: Implement.** Keep the components plain, with no images and colours only through CSS variables, so the brand team can restyle.
- [ ] **Step 4: Run to see them pass.** Expected: PASS.
- [ ] **Step 5: Commit.** Run `git commit -m "game: player play flow"`.

### Task 9: Results screen, logbook, unlocks, share, feedback

**Files:**
- Modify: `game/app/src/client/runState.ts` (add `lastRejected?: string` to `QResult`)
- Create: `game/app/src/client/{history,share}.ts`, `game/app/src/components/{Results,ScoreChart,RoundBars,AnswerReveal,Logbook,Unlocks,RateBox,SuggestBox,ReportButton}.tsx`
- Test: `game/app/src/client/history.test.ts`, `share.test.ts`; extend `e2e/play.spec.ts`

**Interfaces:**
- Consumes: Task 7 `/finish`, `/reveal`, `/report`, `/suggest`, `/rate`; Task 8 `RunState`; `brand`
- Produces:
  - `recordFinished(day: number, total: number): void` (day 0 is ignored)
  - `logbook(today: number): { streak; bestStreak; played; average; best }`. The streak counts back from `today`, or from `today-1` if today isn't played yet.
  - `unlocked(bestStreak: number): number[]`, the thresholds reached out of [5, 14, 30, 60, 100, 150]
  - `shareText(day: number, total: number, levels: (Level | null)[]): string`, formatted as `${brand.name} #${day}\n${total}\n\n${emojis}\n${brand.url}`
- Results screen order and rules are in spec §5.2:
  - When `betterThan === null`, show `brand.t.firstPlayers(n)` and no chart.
  - Each reveal row has a "my answer should have counted" button that posts the player's last rejected text for that slot. Track it in `RunState.results` as `lastRejected?: string`, and add that field to `QResult`.

- [ ] **Step 1: Write the failing tests.**

```ts
// history: finished days 1,2,3,5 and today=5 → streak 1, bestStreak 3, played 4; days 1..5, today=6 (not played) → streak 5
expect(unlocked(14)).toEqual([5, 14]); expect(unlocked(4)).toEqual([]);
expect(shareText(12, 240, ["obvious","rare",null,"deep","gem","solid","deep"]))
  .toBe(`${brand.name} #12\n240\n\n${E.obvious}${E.rare}${brand.missEmoji}${E.deep}${E.gem}${E.solid}${E.deep}\n${brand.url}`);
// e2e: results show total, rank name, 7 bars, "first players" text (n<50), reveal opens with gem first, rating click persists
```

- [ ] **Step 2: Run to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.** Share uses `navigator.share` when available, otherwise clipboard with a "Скопировано" toast.
- [ ] **Step 4: Run to see them pass.** Expected: PASS.
- [ ] **Step 5: Commit.** Run `git commit -m "game: results, logbook, share, feedback"`.

### Task 10: Editor — login, import drafts, question page, test-a-guess, approval

**Files:**
- Create:
  - `game/app/src/middleware.ts`, `game/app/src/app/editor/login/page.tsx`
  - `game/app/src/app/editor/{page,questions/[id]/page,import/page}.tsx`
  - `game/app/src/app/api/editor/{login,import,questions,questions/[id],questions/[id]/test,questions/[id]/approve}/route.ts`
  - `game/app/src/server/sidecar.ts`
  - `game/app/src/server/editor/{import,approve,versions}.ts`
- Test: `game/app/src/server/editor/editor.test.ts` (sidecar mocked with a fake `buildKeys`); one e2e `e2e/editor.spec.ts`

**Interfaces:**
- Consumes: Task 3 sidecar API; Tasks 4, 5, 6 (`invalidateDay`); `game/shared/draft.schema.json` (written here, and Task 13 consumes it)
- Draft schema:
  - `{ version: 1, questions: [{ text, type: QuestionType, limit?, sourceNotes?, answers: [{ text, aliases?: string[], level: Level, reason?, note?, surnameAlone?: boolean }] }] }`
  - At most one answer per question has `level: "gem"`, and it has a `note`.
- Produces:
  - `buildKeys(answers: {id; text; aliases; surnameAlone}[]): Promise<{ keys: Record<number, string[]>; collisions: { key: string; ids: number[] }[] }>`, which POSTs to `SIDECAR_URL` with a 10 s timeout and a clear error when the sidecar is down
  - `importDrafts(json: unknown): Promise<{ created: number; errors: string[] }>`, which validates with ajv and creates questions in `draft` status with one unapproved version
  - `testGuess(questionId: number, guess: string): Promise<{ result: MatchResult; points: number }>`, which builds the index from the current unsaved answer list via `buildKeys`
  - `approveQuestion(questionId: number): Promise<{ ok: true; versionId: number } | { ok: false; errors: string[] }>`
    - Errors: not exactly one gem; gem without a note; zero `obvious`; any sidecar collision; any exploit-check failure (Task 12 `exploitHits`; until Task 12 lands this check is a no-op stub)
    - On success it stores `keys` on every answer and sets `approved_at`.
    - If the question's current version is used in a `day_slots` row with `day ≤ today`, it copies the answers into a new version and points future slots at it (`versions.ts`).
    - Finally it calls `invalidateDay` for affected future days.
- Auth:
  - The `EDITOR_PASSWORD` env is compared with `timingSafeEqual`.
  - The session is an HttpOnly cookie holding an HMAC-signed expiry, valid 30 days.
  - `middleware.ts` guards `/editor/**` (except `/editor/login`) and `/api/editor/**`.
- UI:
  - The list shows status filters.
  - The question page shows answers grouped by level, with level buttons per row, add/remove/edit aliases, gem picker plus note field, the "test a guess" box (showing exact / correction → X / reject), and an Approve button that shows errors.
  - Level by exception: imported answers that have no level get `deep`.

- [ ] **Step 1: Write the failing tests.**

```ts
// importDrafts: valid file with 2 questions → created 2; a gem without note → errors includes "gem"; level "clever" → schema error
// approveQuestion: two gems → ok:false; collision from fake sidecar → ok:false mentioning the key
// approve, schedule version on day 1, today=2, edit an answer level, approve again → new version id; day 1 slot still old id, day 3 slot new id
// testGuess("Калифорня") → kind "correction"
// API without cookie → 401; wrong password → 401; right password → Set-Cookie
```

- [ ] **Step 2: Run to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run to see them pass.** Run the unit tests and the e2e with the real sidecar (`uvicorn` started from `game/sidecar`). Expected: PASS.
- [ ] **Step 5: Commit.** Run `git commit -m "game: editor import, edit, test, approve"`.

### Task 11: Editor — calendar and inbox

**Files:**
- Create:
  - `game/app/src/server/editor/mix.ts`
  - `game/app/src/app/editor/{calendar,inbox}/page.tsx`
  - `game/app/src/app/api/editor/{days/[day],inbox,inbox/[id]}/route.ts`
- Test: `game/app/src/server/editor/mix.test.ts`, extend `editor.test.ts`

**Interfaces:**
- Consumes: Tasks 5, 6 (`invalidateDay`), 10 (approved versions)
- Produces:
  - `checkMix(types: QuestionType[]): string[]`, which returns Russian warnings for fewer than 4 distinct types or more than 2 of one type
  - `bufferDays(today: number, fullDays: number[]): number`, the consecutive fully-scheduled days starting tomorrow
  - `PUT /api/editor/days/[day] {versionIds: number[7]}`, which only accepts approved versions, refuses `day ≤ today` with `409`, and calls `invalidateDay(day)`
  - `GET /api/editor/inbox` returns the newest 200 reports with question text and suggestions
  - `POST /api/editor/inbox/[id] {action: "add_answer"|"add_alias"|"dismiss", answerId?, level?}`. Adding marks the question as needing re-approval: status goes back to `review`.
- UI: a 60-day calendar grid, where each day shows its 7 slots, mix warnings, and a red banner when `bufferDays < 14`. Assigning a question to a slot is a picker from approved questions; drag-and-drop is optional.

- [ ] **Step 1: Write the failing tests.**

```ts
expect(checkMix(["filter","filter","filter","property","category","wordplay","specialist"])).toHaveLength(1);
expect(checkMix(["filter","filter","property","property","category","wordplay","specialist"])).toEqual([]);
expect(bufferDays(10, [11,12,13,15])).toBe(3);
// PUT day=today → 409; PUT with an unapproved version → 400; report add_alias → question status "review"
```

- [ ] **Step 2: Run to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run to see them pass.** Expected: PASS.
- [ ] **Step 5: Commit.** Run `git commit -m "game: editor calendar and inbox"`.

### Task 12: Anti-exploit check

**Files:**
- Create: `game/shared/probes.ru.txt`, `game/app/src/lib/match/exploit.ts`, `game/app/scripts/exploit-check.ts`; add `"exploit-check": "tsx scripts/exploit-check.ts"` to `package.json`
- Modify: `game/app/src/server/editor/approve.ts` (replace the stub)
- Test: `game/app/src/lib/match/exploit.test.ts`

**Interfaces:**
- Consumes: Task 4 `match`, `QuestionIndex`; Task 5 `db`
- Produces:
  - `loadProbes(): string[]`
  - `exploitHits(index: QuestionIndex, probes: string[]): { probe: string; canonical: string; points: number; kind: "exact" | "correction" }[]`, returning hits with `points ≥ 60`
  - Approval fails on any `correction` hit. `exact` hits are listed as warnings that the editor must tick "это правда ответ" to pass. This is a builder call: an exact hit on a real listed answer is legitimate.
  - `npm run exploit-check` checks every question scheduled from today onward, prints its hits, and exits 1 on any correction hit.
- Probe file contents:
  - at least 200 common first names (Russian and international, in Cyrillic, including Джеймс, Мария, Александр)
  - at least 300 frequent Russian nouns
  - 200 random 4–10-letter Cyrillic strings generated with a fixed seed and written into the file (not generated at runtime)

- [ ] **Step 1: Write the failing test.** Use a fixture question with a deep answer "Джеймстаун" and a gem "Джеймсон" (test-only).

```ts
expect(exploitHits(idx, ["Джеймс"]).some(h => h.kind === "correction")).toBe(false); // "джеймс" (6) → 0 typos to "джеймсон"? distance 2 → no
expect(exploitHits(idx, ["Джеймсн"])).toEqual([expect.objectContaining({ kind: "correction", points: 100 })]);
```

- [ ] **Step 2: Run to see it fail.** Expected: FAIL.
- [ ] **Step 3: Implement it and wire it into `approveQuestion`.**
- [ ] **Step 4: Run to see it pass, plus the Task 10 tests.** Expected: PASS.
- [ ] **Step 5: Commit.** Run `git commit -m "game: anti-exploit probes and approval gate"`.

### Task 13: Drafting tools (Gemini) and Wikidata import

**Files:**
- Create: `game/tools/{requirements.txt,draft_schema.py,draft.py,wikidata_import.py,prompts/draft_ru.md}`
- Test: `game/tools/tests/{test_schema.py,test_draft.py,test_wikidata.py}` (HTTP mocked with `respx`)

**Interfaces:**
- Consumes: `game/shared/draft.schema.json` (Task 10)
- Produces:
  - `validate(doc: dict) -> list[str]`
  - CLI `python draft.py --idea "Назовите штат США" --type filter --out drafts/states.json`, or `--ideas 10 --type property`
    - It calls `POST https://generativelanguage.googleapis.com/v1beta/models/$GEMINI_MODEL:generateContent` with `responseMimeType: application/json` and a `responseSchema` derived from the draft schema.
    - `GEMINI_MODEL` is required. Pick a current model by listing `GET /v1beta/models` once.
    - `GEMINI_API_KEY` goes in the `x-goog-api-key` header; in this dev environment the proxy injects it, so any dummy value works.
    - It validates the output and retries once on failure.
  - CLI `python wikidata_import.py --sparql q.rq --question "…" --type filter --out drafts/x.json`
    - It runs the SPARQL query (`?item ?itemLabel` with Russian labels and `skos:altLabel@ru` as aliases).
    - It gets 365-day ru.wikipedia pageviews per item.
    - It assigns levels by rank: top 8 `obvious`, next 30 `solid`, next 25% of the rest `rare`, rest `deep`. There is no gem; the editor picks it.
- `prompts/draft_ru.md` (prompt text, in Russian):
  - the audience is "начитанный русскоязычный взрослый" (world knowledge, not only CIS)
  - assign levels by exception (3–12 obvious, a few dozen solid, a rare band, the rest deep)
  - exactly one gem with a witty one-line note
  - aliases include common spellings and ё variants
  - no politics, war, current events or living politicians
  - answers in Russian spelling
- Network: `query.wikidata.org` and `wikimedia.org` are not on this environment's allowlist. Tests mock HTTP. A real run needs those hosts allowed, or a run from another machine.

- [ ] **Step 1: Write the failing tests.** `validate` rejects two gems and the level "clever". `draft.py` with a mocked Gemini response writes a file that passes `validate`. `wikidata_import` on 50 mocked items gives 8 obvious, 30 solid, 3 rare and 9 deep.
- [ ] **Step 2: Run to see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run to see them pass, then make one real `draft.py` call here.** For example `--idea "Назовите штат США" --type filter`. Import the file through the editor and confirm it lands as a draft.
- [ ] **Step 5: Commit.** Run `git commit -m "game: AI drafting and Wikidata import tools"`.

### Task 14: Packaging, privacy page, seed data, load test

**Files:**
- Create:
  - `game/app/Dockerfile` (multi-stage, standalone output)
  - `game/docker-compose.yml`: `app` (port 3000), `sidecar` (internal), `db` (postgres:17 with a volume); the app runs migrations on start
  - `game/.env.example` (`DATABASE_URL`, `LAUNCH_DATE`, `RECEIPT_SECRET`, `IP_SALT`, `EDITOR_PASSWORD`, `SIDECAR_URL`)
  - `game/app/src/app/(player)/privacy/page.tsx`: copy in `brand.t.privacy` stating what's stored (spec §5.8 and §5.4)
  - `game/app/scripts/seed-dev.ts` (finish the Task 8 stub: day 0, plus days 1–3 with seven questions each)
  - `game/app/scripts/loadtest.ts`
  - `game/README.md`: run locally, run tests, deploy with compose, editor workflow in 6 lines
- Test: the load test is the test.

**Interfaces:**
- Consumes: everything above
- Produces: `npm run loadtest` runs autocannon against `/api/guess` with pre-opened tokens for 2,000 synthetic runs. It runs 500 requests/s for 60 s. Pass: p95 < 200 ms, 0 non-2xx except deliberate 429s from a fixed 5% abusive-device share.

- [ ] **Step 1: Build and start the stack.** Run `docker compose -f game/docker-compose.yml up --build -d` and `curl localhost:3000/api/day`. Expected: JSON with `day`. If Docker isn't available in this environment, run `next build && next start`, Postgres via PGlite-server or a local postgres, and the sidecar with uvicorn, then note it in the README.
- [ ] **Step 2: Seed.** Run `npx tsx scripts/seed-dev.ts`, then play one round in the browser (Playwright screenshot of the results).
- [ ] **Step 3: Load test.** Run `npm run loadtest`. Expected: it prints p95 < 200 ms and PASS. If it fails, profile the guess path (index lookup, rate limiter, receipts) before changing the architecture.
- [ ] **Step 4: Run every test suite.** Run `npx vitest run && npx playwright test --trace off && (cd ../sidecar && python -m pytest -q) && (cd ../tools && python -m pytest -q) && npm run exploit-check`. Expected: all pass.
- [ ] **Step 5: Commit.** Run `git commit -m "game: packaging, privacy page, seed, load test"`.
