import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setDb, type Db } from "@/db/client";
import { makeTestDb, seedDay, type SeedQuestion } from "@/db/testdb";
import { match } from "@/lib/match/matcher";
import { getDay, invalidateDay } from "./daycache";

const fixture: SeedQuestion[] = [0, 1, 2, 3, 4, 5, 6].map((i) => ({
  text: `Вопрос ${i}`,
  type: i === 0 ? "filter" : "category",
  answers: [
    { canonical: `Альфа${i}`, level: "obvious", keys: [`альфа${i}`] },
    { canonical: `Омега${i}`, level: "gem", keys: [`омега${i}`], gemNote: "н" },
  ],
}));

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await makeTestDb());
  setDb(db);
  await seedDay(db, 1, fixture);
});
afterAll(async () => close());
beforeEach(() => {
  invalidateDay(1);
  invalidateDay(99);
  vi.useRealTimers();
});

describe("getDay", () => {
  it("returns 7 slots in order with answers and a working index", async () => {
    const d = await getDay(1);
    expect(d).toHaveLength(7);
    expect(d!.map((q) => q.slot)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(d![2].text).toBe("Вопрос 2");
    expect(d![0].type).toBe("filter");
    expect(d![3].answers.map((a) => a.canonical)).toEqual(["Альфа3", "Омега3"]);
    const r = match(d![3].index, "омега3");
    expect(r.kind).toBe("exact");
  });
  it("returns null for an unscheduled day", async () => {
    expect(await getDay(99)).toBeNull();
  });
  it("shares one in-flight load between concurrent callers and then caches", async () => {
    const spy = vi.spyOn(db, "select");
    const [a, b] = await Promise.all([getDay(1), getDay(1)]);
    expect(a).toBe(b);
    const calls = spy.mock.calls.length;
    await getDay(1);
    expect(spy.mock.calls.length).toBe(calls);
    spy.mockRestore();
  });
  it("caches null for at most 60 s, and invalidateDay drops it", async () => {
    vi.useFakeTimers();
    expect(await getDay(99)).toBeNull();
    await seedDay(db, 99, fixture);
    expect(await getDay(99)).toBeNull(); // still cached
    vi.advanceTimersByTime(61_000);
    expect(await getDay(99)).toHaveLength(7);
    invalidateDay(99);
  });
  it("invalidateDay drops a cached null immediately", async () => {
    expect(await getDay(98)).toBeNull();
    await seedDay(db, 98, fixture);
    invalidateDay(98);
    expect(await getDay(98)).toHaveLength(7);
    invalidateDay(98);
  });
});
