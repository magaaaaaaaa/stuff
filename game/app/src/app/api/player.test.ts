/* eslint-disable @typescript-eslint/no-explicit-any -- parsed JSON bodies in assertions */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { setDb, type Db } from "@/db/client";
import { finishedRuns, pickCounts, practiceGuesses, ratings, reports, suggestions } from "@/db/schema";
import { makeTestDb, seedDay, type SeedQuestion } from "@/db/testdb";
import { invalidateDay } from "@/server/daycache";
import { brand } from "@/brand/brand";
import { flushCounters } from "@/server/counters";
import { invalidateStats } from "@/server/stats";
import { LEVEL_POINTS, type Level } from "@/lib/scoring";
import { GET as dayGET } from "./day/route";
import { POST as openPOST } from "./open/route";
import { POST as guessPOST } from "./guess/route";
import { POST as finishPOST } from "./finish/route";
import { GET as revealGET } from "./reveal/route";
import { POST as reportPOST } from "./report/route";
import { POST as suggestPOST } from "./suggest/route";
import { POST as ratePOST } from "./rate/route";

process.env.LAUNCH_DATE = "2027-02-01"; // day 1 runs 2027-01-31T19:00Z .. 2027-02-01T19:00Z
const T0 = Date.parse("2027-02-01T10:00:00Z");

const STATES: SeedQuestion = {
  text: "Назовите штат США",
  type: "category",
  answers: [
    { canonical: "Калифорния", level: "obvious", keys: ["калифорния", "калифорнии", "калифорнию"] },
    { canonical: "Делавэр", level: "rare", keys: ["делавэр", "делавэра"] },
    { canonical: "Мэн", level: "deep", keys: ["мэн", "мэна"] },
    { canonical: "Северная Дакота", level: "deep", keys: ["северная дакота", "северной дакоты"] },
    { canonical: "Огайо", level: "solid", keys: ["огайо"] },
    { canonical: "Гавайи", level: "gem", keys: ["гавайи", "гавайев"], gemNote: "Единственный архипелаг среди штатов" },
  ],
};
const WORDS: [string, Level][] = [
  ["альфа", "obvious"],
  ["бета", "solid"],
  ["гамма", "rare"],
  ["дельта", "deep"],
  ["эпсилон", "gem"],
];
function wordsQuestion(n: number): SeedQuestion {
  return {
    text: `Назовите букву греческого алфавита, вопрос ${n}`,
    type: "category",
    answers: WORDS.map(([w, level]) => ({
      canonical: w[0].toUpperCase() + w.slice(1),
      level,
      keys: [w],
      gemNote: level === "gem" ? "Заметка" : undefined,
    })),
  };
}
const QUESTIONS = [STATES, ...[1, 2, 3, 4, 5, 6].map(wordsQuestion)];

let db: Db;
let close: () => Promise<void>;
let ipN = 0;
const uuid = () => crypto.randomUUID();

beforeAll(async () => {
  ({ db, close } = await makeTestDb());
  setDb(db);
  await seedDay(db, 1, QUESTIONS);
  await seedDay(db, 0, QUESTIONS);
});
afterAll(async () => close());
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  invalidateDay(1);
  invalidateDay(0);
  invalidateStats(1);
  invalidateStats(0);
});
afterEach(() => vi.useRealTimers());

function post(handler: (r: Request) => Promise<Response>, body: unknown, ip = `10.0.0.${++ipN}`) {
  return handler(
    new Request("http://x/api", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `${ip}, 1.1.1.1` },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}
async function j(res: Response) {
  return { status: res.status, body: (await res.json()) as Record<string, any> };
}

type Player = { day: number; runId: string; deviceId: string };
const newPlayer = (day = 1): Player => ({ day, runId: uuid(), deviceId: uuid() });

async function open(p: Player, q: number) {
  return j(await post(openPOST, { day: p.day, runId: p.runId, deviceId: p.deviceId, q }));
}
async function guess(p: Player, token: string, text: string, extra: Record<string, unknown> = {}) {
  return j(await post(guessPOST, { openToken: token, deviceId: p.deviceId, text, allowCorrection: true, ...extra }));
}
/** Opens question q, guesses `text`, returns the guess response. */
async function play(p: Player, q: number, text: string, extra: Record<string, unknown> = {}) {
  const o = await open(p, q);
  expect(o.status).toBe(200);
  return guess(p, o.body.openToken, text, extra);
}
const ANSWERS = ["Калифорния", "бета", "гамма", "дельта", "эпсилон", "альфа", "бета"];
const EXPECTED_LEVELS: Level[] = ["obvious", "solid", "rare", "deep", "gem", "obvious", "solid"];

async function playAll(p: Player, texts = ANSWERS) {
  const receipts: string[] = [];
  for (let q = 0; q < 7; q++) {
    const g = await play(p, q, texts[q]);
    expect(g.body.status).toBe("accepted");
    receipts.push(g.body.receipt);
  }
  return receipts;
}
const finish = (p: Player, receipts: unknown) =>
  post(finishPOST, { day: p.day, runId: p.runId, deviceId: p.deviceId, receipts }).then(j);
const reveal = async (p: Player, slot: number, extra = "") =>
  j(await revealGET(new Request(`http://x/api/reveal?day=${p.day}&deviceId=${p.deviceId}&slot=${slot}${extra}`)));

describe("GET /api/day", () => {
  it("returns today's number and the reset instant", async () => {
    const r = await j(dayGET());
    expect(r.status).toBe(200);
    expect(r.body.day).toBe(1);
    expect(r.body.resetAt).toBe(Date.parse("2027-02-01T19:00:00Z"));
    expect(Math.abs(r.body.now - Date.now())).toBeLessThan(5000); // server clock, for the client's skew offset
  });
});

describe("GET /api/day brand url (M3)", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("returns the placeholder by default and BRAND_URL when set", async () => {
    vi.stubEnv("BRAND_URL", "");
    expect((await j(dayGET())).body.url).toBe(brand.url);
    vi.stubEnv("BRAND_URL", "https://igra.example");
    expect((await j(dayGET())).body.url).toBe("https://igra.example");
  });
});

describe("happy path", () => {
  it("open, guess, finish: total is the sum of level points, counted is true", async () => {
    const p = newPlayer();
    const receipts = await playAll(p);
    const res = await finish(p, receipts);
    expect(res.status).toBe(200);
    const perQ = EXPECTED_LEVELS.map((l) => LEVEL_POINTS[l]);
    expect(res.body.perQ).toEqual(perQ);
    expect(res.body.total).toBe(perQ.reduce((a, b) => a + b, 0));
    expect(res.body.counted).toBe(true);
    expect(res.body.stats.n).toBe(1);
    expect(res.body.stats.buckets).toHaveLength(20);
    expect(res.body.stats.betterThan).toBeNull();
    expect(res.body.picks).toHaveLength(7);
    expect(res.body.picks.map((x: any) => x.slot)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(res.body.picks.every((x: any) => x.count >= 1 && x.answerId > 0)).toBe(true);
  });

  it("open returns text, slot, deadline = now + 28 s, and a token", async () => {
    const p = newPlayer();
    const o = await open(p, 2);
    expect(o.body).toMatchObject({ text: QUESTIONS[2].text, slot: 2, deadline: T0 + 28_000 });
    expect(typeof o.body.openToken).toBe("string");
  });
});

describe("corrections", () => {
  it("suggests on a typo, accepts on confirm", async () => {
    const p = newPlayer();
    const o = await open(p, 0);
    const s = await guess(p, o.body.openToken, "Калифорня");
    expect(s.body).toEqual({ status: "suggest", canonical: "Калифорния" });
    const a = await guess(p, o.body.openToken, "Калифорня", { confirm: true });
    expect(a.body).toMatchObject({ status: "accepted", canonical: "Калифорния", level: "obvious", points: 10 });
  });

  it("accepts a typo directly when corrections are off", async () => {
    const r = await play(newPlayer(), 0, "Калифорня", { allowCorrection: false });
    expect(r.body).toMatchObject({ status: "accepted", canonical: "Калифорния" });
  });

  it("accepts a typo on a final guess", async () => {
    const r = await play(newPlayer(), 0, "Калифорня", { final: true });
    expect(r.body.status).toBe("accepted");
  });
});

describe("rejections and closing", () => {
  it("rejects unknown text without revealing anything", async () => {
    const r = await play(newPlayer(), 0, "Атлантида");
    expect(r.body).toEqual({ status: "rejected" });
  });

  it("final with an empty box closes with a 0-point receipt", async () => {
    const p = newPlayer();
    const r = await play(p, 0, "", { final: true });
    expect(r.body.status).toBe("closed");
    const res = await finish(p, [r.body.receipt, ...(await restOfRun(p))]);
    expect(res.body.perQ[0]).toBe(0);
  });

  it("final with a non-matching guess closes", async () => {
    const r = await play(newPlayer(), 0, "Атлантида", { final: true });
    expect(r.body.status).toBe("closed");
    expect(typeof r.body.receipt).toBe("string");
  });

  it("an empty non-final guess is rejected, not a 400", async () => {
    const r = await play(newPlayer(), 0, "   ");
    expect(r.body.status).toBe("rejected");
  });

  it("rejects garbage input cleanly: 81 chars, emoji, mixed scripts", async () => {
    const p = newPlayer();
    const o = await open(p, 0);
    for (const text of ["а".repeat(81), "🎉🎉", "Moskва", "Калифорния".repeat(30)]) {
      const r = await guess(p, o.body.openToken, text);
      expect(r.status).toBe(200);
      expect(r.body.status).toBe("rejected");
    }
  });
});

/** Plays q1..q6 with fixed answers and returns their receipts. */
async function restOfRun(p: Player) {
  const out: string[] = [];
  for (let q = 1; q < 7; q++) out.push((await play(p, q, "бета")).body.receipt);
  return out;
}

describe("deadline", () => {
  it("accepts at deadline + 1499 ms and closes at deadline + 1501 ms", async () => {
    const p = newPlayer();
    const o = await open(p, 1);
    const p2 = newPlayer();
    const o2 = await open(p2, 1);
    vi.setSystemTime(o.body.deadline + 1499);
    expect((await guess(p, o.body.openToken, "бета")).body.status).toBe("accepted");
    vi.setSystemTime(o2.body.deadline + 1501);
    const late = await guess(p2, o2.body.openToken, "бета");
    expect(late.body.status).toBe("closed");
    expect(typeof late.body.receipt).toBe("string");
  });

  it("a late closed guess scores 0 at finish", async () => {
    const p = newPlayer();
    const o = await open(p, 0);
    vi.setSystemTime(o.body.deadline + 1501);
    const late = await guess(p, o.body.openToken, "Калифорния");
    vi.setSystemTime(T0);
    const rest = await restOfRun(p);
    const res = await finish(p, [late.body.receipt, ...rest]);
    expect(res.body.perQ[0]).toBe(0);
  });

  it("reopening a question after 10 s returns the original deadline", async () => {
    const p = newPlayer();
    const first = await open(p, 3);
    vi.setSystemTime(T0 + 10_000);
    const again = await open(p, 3);
    expect(again.body.deadline).toBe(first.body.deadline);
  });
});

describe("first receipt wins (R11)", () => {
  it("a later, higher-level guess returns the original receipt", async () => {
    const p = newPlayer();
    const o = await open(p, 1);
    const first = await guess(p, o.body.openToken, "альфа");
    expect(first.body).toMatchObject({ status: "accepted", points: 10 });
    const second = await guess(p, o.body.openToken, "эпсилон");
    expect(second.body).toEqual(first.body);
    // a fresh open of the same question hands back the same token deadline, still locked
    const o2 = await open(p, 1);
    expect((await guess(p, o2.body.openToken, "эпсилон")).body).toEqual(first.body);
  });

  it("closed is remembered too, even for a later correct answer", async () => {
    const p = newPlayer();
    const o = await open(p, 1);
    const closed = await guess(p, o.body.openToken, "ничего", { final: true });
    expect(closed.body.status).toBe("closed");
    expect((await guess(p, o.body.openToken, "эпсилон")).body).toEqual(closed.body);
  });

  it("rejected and suggest do not lock", async () => {
    const p = newPlayer();
    const o = await open(p, 0);
    expect((await guess(p, o.body.openToken, "Атлантида")).body.status).toBe("rejected");
    expect((await guess(p, o.body.openToken, "Калифорня")).body.status).toBe("suggest");
    expect((await guess(p, o.body.openToken, "Гавайи")).body).toMatchObject({ status: "accepted", points: 100 });
  });

  it("is per question", async () => {
    const p = newPlayer();
    expect((await play(p, 1, "альфа")).body.points).toBe(10);
    expect((await play(p, 2, "эпсилон")).body.points).toBe(100);
  });
});

describe("open window", () => {
  it("accepts yesterday's day 20 min after the reset and refuses at 31 min", async () => {
    vi.setSystemTime(Date.parse("2027-02-01T19:20:00Z"));
    expect((await open(newPlayer(1), 0)).status).toBe(200);
    vi.setSystemTime(Date.parse("2027-02-01T19:31:00Z"));
    const late = await open(newPlayer(1), 0);
    expect(late.status).toBe(409);
    expect(late.body).toEqual({ error: "day_over" });
  });

  it("refuses a future day, always allows day 0", async () => {
    expect((await open(newPlayer(2), 0)).status).toBe(409);
    vi.setSystemTime(Date.parse("2027-03-20T00:00:00Z"));
    expect((await open(newPlayer(0), 0)).status).toBe(200);
  });

  it("a run that straddles midnight still guesses against its own day", async () => {
    vi.setSystemTime(Date.parse("2027-02-01T18:59:40Z"));
    const p = newPlayer();
    const o = await open(p, 0);
    vi.setSystemTime(Date.parse("2027-02-01T19:00:05Z"));
    expect((await guess(p, o.body.openToken, "Гавайи")).body.status).toBe("accepted");
  });

  it("finish is accepted 20 min after the reset and refused after 31 min", async () => {
    vi.setSystemTime(Date.parse("2027-02-01T18:55:00Z"));
    const p = newPlayer();
    const receipts = await playAll(p);
    vi.setSystemTime(Date.parse("2027-02-01T19:31:00Z"));
    expect((await finish(p, receipts)).status).toBe(409);
    vi.setSystemTime(Date.parse("2027-02-01T19:20:00Z"));
    expect((await finish(p, receipts)).status).toBe(200);
  });
});

describe("finish", () => {
  it("the second finish from the same device is not counted and does not add picks", async () => {
    const p = newPlayer();
    const receipts = await playAll(p);
    const first = await finish(p, receipts);
    await flushCounters();
    const snapshot = async () =>
      (await db.select().from(pickCounts).where(eq(pickCounts.day, 1))).map((r) => `${r.answerId}:${r.count}`).sort();
    const before = await snapshot();
    const second = await finish(p, receipts);
    await flushCounters();
    expect(first.body.counted).toBe(true);
    expect(second.status).toBe(200);
    expect(second.body.counted).toBe(false);
    expect(await snapshot()).toEqual(before);
    const rowsForDevice = await db.select().from(finishedRuns).where(
      and(eq(finishedRuns.day, 1), eq(finishedRuns.deviceId, p.deviceId)),
    );
    expect(rowsForDevice).toHaveLength(1);
  });

  it("a second device on a fresh run is counted separately", async () => {
    const a = newPlayer();
    const b = newPlayer();
    expect((await finish(a, await playAll(a))).body.counted).toBe(true);
    expect((await finish(b, await playAll(b))).body.counted).toBe(true);
  });

  it("rejects receipts from another run, wrong count, duplicates, wrong day, junk", async () => {
    const a = newPlayer();
    const b = newPlayer();
    const ra = await playAll(a);
    const rb = await playAll(b);
    expect((await finish(a, [...ra.slice(0, 6), rb[6]])).status).toBe(400);
    expect((await finish(a, ra.slice(0, 6))).status).toBe(400);
    expect((await finish(a, [...ra, ra[0]])).status).toBe(400);
    expect((await finish(a, [...ra.slice(0, 6), ra[0]])).status).toBe(400);
    expect((await finish(a, [...ra.slice(0, 6), "garbage"])).status).toBe(400);
    expect((await finish(a, "nope")).status).toBe(400);
    const wrongRun = await post(finishPOST, { day: 1, runId: uuid(), deviceId: a.deviceId, receipts: ra }).then(j);
    expect(wrongRun.status).toBe(400);
    const wrongDay = await post(finishPOST, { day: 0, runId: a.runId, deviceId: a.deviceId, receipts: ra }).then(j);
    expect(wrongDay.status).toBe(400);
  });

  it("the same receipts under a second deviceId are a 400, not an uncounted finish", async () => {
    const a = newPlayer();
    const receipts = await playAll(a);
    const res = await post(finishPOST, { day: 1, runId: a.runId, deviceId: uuid(), receipts }).then(j);
    expect(res.status).toBe(400);
    expect((await finish(a, receipts)).body.counted).toBe(true);
  });

  it("an open token is not a receipt", async () => {
    const a = newPlayer();
    const tokens: string[] = [];
    for (let q = 0; q < 7; q++) tokens.push((await open(a, q)).body.openToken);
    expect((await finish(a, tokens)).status).toBe(400);
  });

  it("the 50th counted finish makes the percentile available", async () => {
    invalidateStats(0);
    const rows = Array.from({ length: 50 }, () => ({
      day: 0,
      deviceId: uuid(),
      runId: uuid(),
      total: 50,
      perQ: [10, 10, 10, 10, 10, 0, 0],
      answerIds: [1, 1, 1, 1, 1, 0, 0],
    }));
    await db.insert(finishedRuns).values(rows);
    const p = newPlayer(0);
    const res = await finish(p, await playAll(p));
    expect(res.body.counted).toBe(true);
    expect(res.body.stats.n).toBe(51);
    expect(res.body.stats.betterThan).toBe(98);
  });
});

describe("reveal", () => {
  it("is forbidden before finishing and lists gem first after", async () => {
    const p = newPlayer();
    const receipts = await playAll(p);
    expect((await reveal(p, 0)).status).toBe(403);
    await finish(p, receipts);
    await flushCounters();
    const r = await reveal(p, 0);
    expect(r.status).toBe(200);
    expect(r.body.total).toBe(6);
    expect(r.body.answers[0]).toMatchObject({ canonical: "Гавайи", level: "gem", note: "Единственный архипелаг среди штатов" });
    expect(r.body.answers.map((a: any) => a.canonical)).toEqual([
      "Гавайи",
      "Мэн",
      "Северная Дакота",
      "Делавэр",
      "Огайо",
      "Калифорния",
    ]);
    expect(r.body.answers.every((a: any) => typeof a.count === "number")).toBe(true);
  });

  it("filters by level and pages", async () => {
    const p = newPlayer();
    await finish(p, await playAll(p));
    const deep = await reveal(p, 0, "&level=deep");
    expect(deep.body.total).toBe(2);
    expect(deep.body.answers.map((a: any) => a.canonical)).toEqual(["Мэн", "Северная Дакота"]);
    const page1 = await reveal(p, 0, "&page=1");
    expect(page1.body.answers).toEqual([]);
    expect(page1.body.total).toBe(6);
  });

  it("is forbidden for another device and 400 on bad query", async () => {
    const p = newPlayer();
    await finish(p, await playAll(p));
    expect((await reveal({ ...p, deviceId: uuid() }, 0)).status).toBe(403);
    expect((await reveal(p, 9)).status).toBe(400);
    expect((await reveal(p, 0, "&level=bogus")).status).toBe(400);
    const bad = await j(await revealGET(new Request("http://x/api/reveal?day=x&deviceId=y&slot=z")));
    expect(bad.status).toBe(400);
  });
});

describe("rate limits", () => {
  it("the 11th guess within one second from one device is 429", async () => {
    const p = newPlayer();
    const o = await open(p, 0);
    const ip = "9.9.9.9";
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const r = await post(guessPOST, { openToken: o.body.openToken, deviceId: p.deviceId, text: "нет", allowCorrection: true }, ip);
      statuses.push(r.status);
      if (i === 10) expect(await r.json()).toEqual({ error: "rate_limited" });
    }
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it("an IP is limited to 30 guesses per second across devices", async () => {
    const ip = "9.9.9.10";
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++) {
      const p = newPlayer();
      const o = await open(p, 0);
      statuses.push((await post(guessPOST, { openToken: o.body.openToken, deviceId: p.deviceId, text: "нет", allowCorrection: true }, ip)).status);
    }
    expect(statuses.slice(0, 30).every((s) => s === 200)).toBe(true);
    expect(statuses[30]).toBe(429);
  });
});

describe("stale tokens and reloads (I2)", () => {
  it("a final guess with a token from hours ago, same day, closes with a receipt (not 400)", async () => {
    const p = newPlayer();
    const o = await open(p, 0);
    vi.setSystemTime(o.body.deadline + 3 * 3600_000);
    const r = await guess(p, o.body.openToken, "Калифорния", { final: true });
    expect(r.status).toBe(200);
    expect(r.body.status).toBe("closed");
    expect(typeof r.body.receipt).toBe("string");
  });

  it("a final guess after the day's window closed returns closed, not 400, and finish then says day_over", async () => {
    vi.setSystemTime(Date.parse("2027-02-01T18:59:00Z"));
    const p = newPlayer();
    const o = await open(p, 0);
    vi.setSystemTime(Date.parse("2027-02-01T19:31:00Z")); // 30 min window is over
    const r = await guess(p, o.body.openToken, "Калифорния", { final: true });
    expect(r.status).toBe(200);
    expect(r.body.status).toBe("closed");
    const receipts = Array(7).fill(r.body.receipt);
    expect((await finish(p, receipts)).status).toBe(409);
  });

  it("reloading hours later does not grant a fresh 25 s for an already opened question", async () => {
    const p = newPlayer();
    const first = await open(p, 2);
    vi.setSystemTime(T0 + 3 * 3600_000);
    const again = await open(p, 2);
    expect(again.body.deadline).toBe(first.body.deadline);
    // the old deadline is long gone, so the question closes at 0 points
    const r = await guess(p, again.body.openToken, "бета");
    expect(r.body.status).toBe("closed");
  });

  it("the first answer stays locked after 3 h (the old 2 h lock expiry)", async () => {
    const p = newPlayer();
    const o = await open(p, 1);
    const first = await guess(p, o.body.openToken, "альфа");
    expect(first.body).toMatchObject({ status: "accepted", points: 10 });
    vi.setSystemTime(T0 + 3 * 3600_000);
    expect((await guess(p, o.body.openToken, "эпсилон")).body).toEqual(first.body);
  });

  it("the same run id on another day has its own deadline and lock", async () => {
    const p = newPlayer(1);
    const a = await open(p, 0);
    const practice = await open({ ...p, day: 0 }, 0);
    expect(practice.body.deadline).toBe(a.body.deadline); // both just opened at T0
    vi.setSystemTime(T0 + 10_000);
    expect((await open({ ...p, day: 0 }, 0)).body.deadline).toBe(a.body.deadline);
    const g1 = await guess(p, a.body.openToken, "Гавайи");
    const g0 = await guess({ ...p, day: 0 }, practice.body.openToken, "Калифорния");
    expect(g1.body.points).toBe(100);
    expect(g0.body.points).toBe(10);
  });
});

describe("endpoint throttles and the counted-finish cap (I1)", () => {
  const ipHeader = (ip: string) => ({ "content-type": "application/json", "x-forwarded-for": ip });

  it("/open: the 121st request in a minute from one IP is 429", async () => {
    const p = newPlayer();
    const statuses: number[] = [];
    for (let i = 0; i < 121; i++) statuses.push((await post(openPOST, { day: 1, runId: p.runId, deviceId: p.deviceId, q: 0 }, "8.8.1.1")).status);
    expect(statuses.slice(0, 120).every((s) => s === 200)).toBe(true);
    expect(statuses[120]).toBe(429);
  });

  it("/finish: the 21st request in a minute from one IP is 429", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) {
      statuses.push((await post(finishPOST, { day: 1, runId: uuid(), deviceId: uuid(), receipts: ["x", "x", "x", "x", "x", "x", "x"] }, "8.8.1.2")).status);
    }
    expect(statuses.slice(0, 20).every((s) => s === 400)).toBe(true);
    expect(statuses[20]).toBe(429);
  });

  it("/reveal: the 61st request in a minute from one IP is 429", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 61; i++) {
      const res = await revealGET(new Request(`http://x/api/reveal?day=1&deviceId=${uuid()}&slot=0`, { headers: ipHeader("8.8.1.3") }));
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 60).every((s) => s === 403)).toBe(true);
    expect(statuses[60]).toBe(429);
  });

  it("past 50 counted finishes per IP per day the finish succeeds with a score but is not counted", async () => {
    invalidateStats(1);
    const before = (await db.select().from(finishedRuns).where(and(eq(finishedRuns.day, 1), eq(finishedRuns.counted, true)))).length;
    let capped: Awaited<ReturnType<typeof finish>> | undefined;
    let last: Player | undefined;
    for (let i = 0; i < 51; i++) {
      const p = newPlayer();
      const receipts = await playAll(p);
      // finish from a fixed IP, pausing the per-minute /finish limit by moving the clock one minute per run
      vi.setSystemTime(T0 + (i + 1) * 61_000);
      const res = await post(finishPOST, { day: 1, runId: p.runId, deviceId: p.deviceId, receipts }, "8.8.2.2").then(j);
      expect(res.status).toBe(200);
      if (i < 50) expect(res.body.counted).toBe(true);
      else {
        capped = res;
        last = p;
      }
    }
    expect(capped!.body.counted).toBe(false);
    expect(capped!.body.total).toBeGreaterThan(0);
    expect(capped!.body.perQ).toHaveLength(7);
    expect(capped!.body.stats.n).toBe(before + 50); // the 51st is not in the chart
    // the capped player still gets the reveal
    expect((await reveal(last!, 0)).status).toBe(200);
    // and their answers are not in the pick counts
    const rows = await db.select().from(finishedRuns).where(and(eq(finishedRuns.day, 1), eq(finishedRuns.deviceId, last!.deviceId)));
    expect(rows[0].counted).toBe(false);
  });
});

describe("validation and secrecy", () => {
  it("open and rejected responses never contain answers or canonicals", async () => {
    const p = newPlayer();
    const o = await open(p, 0);
    const rej = await guess(p, o.body.openToken, "нет такого");
    for (const body of [o.body, rej.body]) {
      const s = JSON.stringify(body);
      expect(s).not.toContain("answers");
      for (const a of STATES.answers) expect(s).not.toContain(a.canonical);
    }
  });

  it("returns 400 for malformed JSON and bad bodies on every POST route", async () => {
    for (const h of [openPOST, guessPOST, finishPOST, reportPOST, suggestPOST, ratePOST]) {
      expect((await post(h, "{not json")).status).toBe(400);
      expect((await post(h, {})).status).toBe(400);
      expect((await post(h, "null")).status).toBe(400);
      expect((await post(h, "[]")).status).toBe(400);
    }
    expect((await post(openPOST, { day: 1, runId: "x", deviceId: "y", q: 0 })).status).toBe(400);
    expect((await post(openPOST, { day: 1, runId: uuid(), deviceId: uuid(), q: 7 })).status).toBe(400);
  });

  it("guess: 403 on device mismatch, 400 on a bad or wrong-kind token", async () => {
    const p = newPlayer();
    const o = await open(p, 0);
    const mismatch = await post(guessPOST, { openToken: o.body.openToken, deviceId: uuid(), text: "x", allowCorrection: true }).then(j);
    expect(mismatch.status).toBe(403);
    const bad = await post(guessPOST, { openToken: "abc.def", deviceId: p.deviceId, text: "x", allowCorrection: true }).then(j);
    expect(bad.status).toBe(400);
    const receipt = (await play(newPlayer(), 1, "бета")).body.receipt;
    const wrongKind = await post(guessPOST, { openToken: receipt, deviceId: p.deviceId, text: "x", allowCorrection: true }).then(j);
    expect(wrongKind.status).toBe(400);
  });

  it("an unscheduled day is a 404, not a 500", async () => {
    vi.setSystemTime(Date.parse("2027-02-02T10:00:00Z")); // day 2, nothing scheduled
    const r = await open(newPlayer(2), 0);
    expect(r.status).toBe(404);
    expect(r.body).toEqual({ error: "not_scheduled" }); // distinct from a missing slot, so the client stops retrying
  });
});

describe("practice", () => {
  it("day 0 stores each evaluated guess as a practice guess", async () => {
    const p = newPlayer(0);
    const before = (await db.select().from(practiceGuesses)).length;
    await play(p, 0, "Гавайи");
    await play(p, 1, "нет такого");
    const all = await db.select().from(practiceGuesses);
    expect(all.length - before).toBe(2);
    expect(all.some((r) => r.typed === "Гавайи" && r.answerId !== null)).toBe(true);
    expect(all.some((r) => r.typed === "нет такого" && r.answerId === null)).toBe(true);
  });

  it("day 1 guesses are not stored", async () => {
    const before = (await db.select().from(practiceGuesses)).length;
    await play(newPlayer(1), 0, "Гавайи");
    expect((await db.select().from(practiceGuesses)).length).toBe(before);
  });
});

describe("report, suggest, rate", () => {
  it("stores a report against the question version", async () => {
    const p = newPlayer();
    const r = await post(reportPOST, { day: 1, slot: 0, deviceId: p.deviceId, typed: "Кали" }).then(j);
    expect(r).toEqual({ status: 200, body: { ok: true } });
    const saved = await db.select().from(reports).where(eq(reports.typed, "Кали"));
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ day: 1, slot: 0 });
  });

  it("rejects a report for an unknown slot", async () => {
    const p = newPlayer();
    expect((await post(reportPOST, { day: 1, slot: 9, deviceId: p.deviceId, typed: "x" })).status).toBe(400);
    expect((await post(reportPOST, { day: 77, slot: 0, deviceId: p.deviceId, typed: "x" })).status).toBe(404);
  });

  it("stores suggestions up to 300 chars", async () => {
    expect((await post(suggestPOST, { text: "Назовите реку" }).then(j)).body).toEqual({ ok: true });
    expect((await db.select().from(suggestions)).map((s) => s.text)).toContain("Назовите реку");
    expect((await post(suggestPOST, { text: "я".repeat(301) })).status).toBe(400);
    expect((await post(suggestPOST, { text: "   " })).status).toBe(400);
  });

  it("rate upserts and validates stars", async () => {
    const p = newPlayer();
    for (const stars of [2, 5]) {
      expect((await post(ratePOST, { day: 1, deviceId: p.deviceId, stars }).then(j)).body).toEqual({ ok: true });
    }
    const rows = await db.select().from(ratings).where(eq(ratings.deviceId, p.deviceId));
    expect(rows).toEqual([{ day: 1, deviceId: p.deviceId, stars: 5 }]);
    expect((await post(ratePOST, { day: 1, deviceId: p.deviceId, stars: 6 })).status).toBe(400);
    expect((await post(ratePOST, { day: 1, deviceId: p.deviceId, stars: 0 })).status).toBe(400);
    expect((await post(ratePOST, { day: 1, deviceId: p.deviceId, stars: 2.5 })).status).toBe(400);
  });
});
