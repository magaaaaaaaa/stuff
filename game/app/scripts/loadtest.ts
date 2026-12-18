/**
 * Load test of /api/guess: 500 req/s for 60 s against a running production build.
 *
 *   export DATABASE_URL=.../game_loadtest LAUNCH_DATE=... RECEIPT_SECRET=... IP_SALT=...
 *   npm run build
 *   npm run loadtest -- --seed-only      # seed first: the server caches the day's questions
 *   npm start &                          # production server, same env
 *   npm run loadtest -- --no-seed        # drive the load (without a flag it seeds, then runs)
 *   (--yes allows a database whose name does not end in _dev/_e2e/_test/_loadtest)
 *
 * Seeds today's day (the synthetic 4,500-key question in slot 0 and 6 dev questions), signs 2,000 runs x 7
 * open tokens with RECEIPT_SECRET (so they stay valid for the whole test), then drives /api/guess with
 * autocannon. A fixed 5% of the traffic comes from 2 abusive devices that exceed the 10/s device limit;
 * their 429s are expected, any other non-2xx fails. Pass: p95 < 200 ms on 2xx and no other non-2xx.
 * Each synthetic device gets its own x-forwarded-for, since that drives the per-IP limit (30/s).
 */
import { randomUUID } from "node:crypto";
import autocannon from "autocannon";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import type { Db } from "../src/db/client";
import { seedDay } from "../src/db/testdb";
import { dayNumber } from "../src/lib/day";
import { assertSeedAllowed } from "../src/lib/dev-safety";
import { signOpen } from "../src/lib/receipts";
import { DEV_QUESTIONS } from "./dev-questions";
import { bigQuestion, rng } from "./loadtest-seed";

const RATE = 500;
const DURATION_S = 60;
const RUNS = 2000;
const ABUSIVE_SHARE = 0.05;
const ABUSIVE_DEVICES = 2;
const P95_LIMIT_MS = 200;
const CONNECTIONS = 64;
const BIG_SHARE = 0.75;

type Run = { deviceId: string; runId: string; ip: string; tokens: string[] };

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

async function main(): Promise<number> {
  const url = process.env.DATABASE_URL;
  const launch = process.env.LAUNCH_DATE;
  if (!launch) throw new Error("LAUNCH_DATE is not set");
  if (!process.env.RECEIPT_SECRET) throw new Error("RECEIPT_SECRET must be set (the same value as the server's)");
  const base = process.env.BASE_URL ?? "http://localhost:3000";
  const day = dayNumber(new Date(), launch);
  if (day < 1) throw new Error("LAUNCH_DATE is in the future: today is not playable");

  const questions = [bigQuestion(), ...DEV_QUESTIONS.slice(1)];
  if (!process.argv.includes("--no-seed")) {
    if (!url) throw new Error("DATABASE_URL is not set");
    assertSeedAllowed({ databaseUrl: url, nodeEnv: process.env.NODE_ENV, yes: process.argv.includes("--yes") });
    const sql = postgres(url, { max: 1 });
    const db = drizzle(sql, { schema }) as unknown as Db;
    await db.delete(schema.finishedRuns).where(eq(schema.finishedRuns.day, day));
    await db.delete(schema.daySlots).where(eq(schema.daySlots.day, day));
    await seedDay(db, day, questions);
    await sql.end();
    console.log(`seeded day ${day}: slot 0 has ${questions[0].answers.reduce((n, a) => n + a.keys.length, 0)} keys`);
  }
  if (process.argv.includes("--seed-only")) return 0;
  const keyCount = questions[0].answers.reduce((n, a) => n + a.keys.length, 0);
  if (keyCount < 4000) throw new Error(`large question has only ${keyCount} keys`);

  // Pre-opened runs. The deadline is far enough away for the whole test (the guess path ignores the open time).
  const r = rng(42);
  const deadline = Date.now() + (DURATION_S + 600) * 1000;
  const runs: Run[] = Array.from({ length: RUNS }, (_, i) => {
    const deviceId = randomUUID();
    const runId = randomUUID();
    const ip = `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;
    const tokens = Array.from({ length: 7 }, (_, q) => signOpen({ day, runId, deviceId, q, deadline }));
    return { deviceId, runId, ip, tokens };
  });
  const abusive = runs.slice(0, ABUSIVE_DEVICES);

  // The server locks the first accepted result per (run, q) and replays it without calling match(). To keep
  // match() on the hot path: 75% of the traffic goes to the 4,500-key question (slot 0), an exact key is only
  // sent to a slot this client has not seen locked, and everything else is a typo or garbage (neither locks).
  const locked = new Set<string>(); // "run:q" slots this client has seen accepted (or closed)
  const pickText = (q: number, slotLocked: boolean): string => {
    const keys = questions[q].answers.flatMap((a) => a.keys);
    const k = keys[Math.floor(r() * keys.length)];
    const x = r();
    if (x < 0.02 && !slotLocked) return k;
    if (x < 0.5) return k.slice(0, -1) + "ъ";
    return "xq" + Math.floor(r() * 1e9).toString(36);
  };
  const pickQ = (): number => (r() < BIG_SHARE ? 0 : 1 + Math.floor(r() * 6));

  type Ctx = { abusive?: boolean; big?: boolean; replay?: boolean; slot?: string };
  const tally = { ok: 0, abusive429: 0, abusiveOther: 0, legitBad: [] as number[], matched: 0, matchedBig: 0 };
  const okLatency: number[] = [];
  const allLatency: number[] = [];

  let finish!: (r: autocannon.Result) => void;
  const done = new Promise<autocannon.Result>((res) => (finish = res));
  const instance = autocannon({
    url: `${base}/api/guess`,
    connections: CONNECTIONS,
    overallRate: RATE,
    duration: DURATION_S,
    requests: [
      {
        method: "POST",
        setupRequest: (req: autocannon.Request, context: object) => {
          const isAbusive = r() < ABUSIVE_SHARE;
          const run = isAbusive ? abusive[Math.floor(r() * abusive.length)] : runs[ABUSIVE_DEVICES + Math.floor(r() * (RUNS - ABUSIVE_DEVICES))];
          const q = pickQ();
          const slot = `${run.runId}:${q}`;
          const c = context as Ctx;
          c.abusive = isAbusive;
          c.big = q === 0;
          c.slot = slot;
          c.replay = locked.has(slot);
          req.headers = { "content-type": "application/json", "x-forwarded-for": run.ip };
          req.body = JSON.stringify({
            openToken: run.tokens[q],
            deviceId: run.deviceId,
            text: pickText(q, locked.has(slot)),
            allowCorrection: true,
          });
          return req;
        },
        onResponse: (status: number, body: string, context: object) => {
          const c = context as Ctx;
          const isAbusive = c.abusive;
          if (status >= 200 && status < 300) {
            tally.ok++;
            // A 2xx that was not a replay of an already locked slot ran match() on that question's index.
            if (!c.replay) {
              tally.matched++;
              if (c.big) tally.matchedBig++;
            }
            try {
              const st = JSON.parse(String(body)).status;
              if (st === "accepted" || st === "closed") locked.add(c.slot!);
            } catch {
              /* not JSON: ignore */
            }
          } else if (isAbusive && status === 429) tally.abusive429++;
          else if (isAbusive) tally.abusiveOther++;
          else tally.legitBad.push(status);
        },
      },
    ],
  }, (err, res) => {
    if (err) throw err;
    finish(res);
  });
  instance.on("response", (_c: unknown, status: number, _bytes: number, ms: number) => {
    allLatency.push(ms);
    if (status >= 200 && status < 300) okLatency.push(ms);
  });
  autocannon.track(instance, { renderProgressBar: false, renderResultsTable: false, renderLatencyTable: false });
  const result = await done;

  const ok = [...okLatency].sort((a, b) => a - b);
  const all = [...allLatency].sort((a, b) => a - b);
  const p = (s: number[]) => `p50 ${percentile(s, 50).toFixed(1)} ms, p95 ${percentile(s, 95).toFixed(1)} ms, p99 ${percentile(s, 99).toFixed(1)} ms`;
  const total = tally.ok + tally.abusive429 + tally.abusiveOther + tally.legitBad.length;
  console.log(`requests: ${total} (${(total / DURATION_S).toFixed(0)} req/s avg; autocannon mean ${result.requests.average} req/s)`);
  console.log(`share of requests that ran match(): ${((100 * tally.matched) / total).toFixed(1)}% (${tally.matched}); on the ${keyCount}-key question: ${((100 * tally.matchedBig) / total).toFixed(1)}% (${tally.matchedBig}). Client-derived: 2xx not sent to a slot already seen locked; the rest are replays or rate-limited`);
  console.log(`2xx: ${tally.ok}; expected 429 (abusive devices): ${tally.abusive429}`);
  console.log(`unexpected: abusive non-429 ${tally.abusiveOther}, other devices non-2xx ${tally.legitBad.length} ${JSON.stringify(tally.legitBad.slice(0, 5))}`);
  console.log(`autocannon errors ${result.errors}, timeouts ${result.timeouts}, non2xx ${result.non2xx}`);
  console.log(`latency 2xx: ${p(ok)}`);
  console.log(`latency all: ${p(all)}`);

  const p95 = percentile(ok, 95);
  const failures: string[] = [];
  if (!(p95 < P95_LIMIT_MS)) failures.push(`p95 ${p95.toFixed(1)} ms >= ${P95_LIMIT_MS} ms`);
  if (tally.legitBad.length || tally.abusiveOther) failures.push("unexpected non-2xx responses");
  if (result.errors || result.timeouts) failures.push("connection errors or timeouts");
  if (total < RATE * DURATION_S * 0.95) failures.push(`only ${total} requests were served of ${RATE * DURATION_S}`);
  if (tally.matchedBig < total * 0.5) failures.push(`only ${tally.matchedBig} requests ran match() on the large question`);
  if (tally.abusive429 === 0) failures.push("the abusive devices were never rate limited");
  console.log(failures.length ? `FAIL: ${failures.join("; ")}` : "PASS");
  return failures.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(e.message ?? e);
    process.exit(1);
  },
);
