import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setDb, type Db } from "@/db/client";
import { finishedRuns, pickCounts } from "@/db/schema";
import { makeTestDb } from "@/db/testdb";
import { betterThan, getDayStats, invalidateStats, pickCounts as getPickCounts } from "./stats";

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await makeTestDb());
  setDb(db);
});
afterAll(async () => close());
beforeEach(() => vi.useRealTimers());

const uuid = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const run = (day: number, i: number, total: number) => ({
  day, deviceId: uuid(i), runId: uuid(1000 + i), total, perQ: [], answerIds: [],
});

describe("getDayStats", () => {
  it("buckets by 35 points, 700 in the last bucket", async () => {
    const vals = [...Array(50).fill(100), ...Array(49).fill(400), 700];
    await db.insert(finishedRuns).values(vals.map((v, i) => run(1, i, v)));
    const s = await getDayStats(1);
    expect(s.n).toBe(100);
    expect(s.buckets).toHaveLength(20);
    expect(s.buckets[2]).toBe(50);
    expect(s.buckets[11]).toBe(49);
    expect(s.buckets[19]).toBe(1);
  });
  it("caches for 30 s", async () => {
    vi.useFakeTimers();
    invalidateStats(2);
    await db.insert(finishedRuns).values(run(2, 1, 0));
    expect((await getDayStats(2)).n).toBe(1);
    await db.insert(finishedRuns).values(run(2, 2, 0));
    expect((await getDayStats(2)).n).toBe(1);
    vi.advanceTimersByTime(31_000);
    expect((await getDayStats(2)).n).toBe(2);
  });
  it("an empty day has n 0", async () => {
    expect(await getDayStats(50)).toEqual({ n: 0, buckets: Array(20).fill(0) });
  });
});

describe("betterThan", () => {
  const mk = (n: number, at: Record<number, number>) => {
    const buckets = Array(20).fill(0);
    for (const [k, v] of Object.entries(at)) buckets[Number(k)] = v;
    return { n, buckets };
  };
  it("is null under 50 runs", () => {
    expect(betterThan(mk(49, { 2: 49 }), 300)).toBeNull();
  });
  it("counts strictly lower buckets, rounded down", () => {
    const s = mk(100, { 2: 50, 11: 50 });
    expect(betterThan(s, 400)).toBe(50);
    expect(betterThan(s, 100)).toBe(0);
    expect(betterThan(s, 700)).toBe(100);
    expect(betterThan(mk(60, { 0: 20, 5: 40 }), 200)).toBe(33);
  });
});

describe("pickCounts", () => {
  it("returns counts for the given ids only", async () => {
    await db.insert(pickCounts).values([
      { day: 1, answerId: 10, count: 4 }, { day: 1, answerId: 11, count: 2 }, { day: 2, answerId: 10, count: 9 },
    ]);
    expect(await getPickCounts(1, [10, 11, 12])).toEqual({ 10: 4, 11: 2 });
    expect(await getPickCounts(1, [])).toEqual({});
  });
});
