import { afterEach, beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { setDb, type Db } from "@/db/client";
import { pickCounts } from "@/db/schema";
import { makeTestDb } from "@/db/testdb";
import { firstDeadline, firstReceipt, flushCounters, incPick, ipKey, rateLimit, startFlusher } from "./counters";

process.env.IP_SALT = "salt";
let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await makeTestDb());
  setDb(db);
});
afterAll(async () => close());
afterEach(() => vi.useRealTimers());

async function count(day: number, id: number) {
  const r = await db.select().from(pickCounts).where(and(eq(pickCounts.day, day), eq(pickCounts.answerId, id)));
  return r[0]?.count;
}

describe("pick counters", () => {
  it("flushes and accumulates", async () => {
    incPick(1, 5); incPick(1, 5); incPick(1, 5);
    await flushCounters();
    expect(await count(1, 5)).toBe(3);
    incPick(1, 5);
    await flushCounters();
    expect(await count(1, 5)).toBe(4);
  });
  it("an empty flush is a no-op", async () => {
    await expect(flushCounters()).resolves.toBeUndefined();
  });
  it("merges picks back when the write fails, with no loss or double count", async () => {
    incPick(2, 7); incPick(2, 7);
    const spy = vi.spyOn(db, "insert").mockImplementationOnce(() => { throw new Error("db down"); });
    await expect(flushCounters()).rejects.toThrow("db down");
    spy.mockRestore();
    incPick(2, 7);
    await flushCounters();
    expect(await count(2, 7)).toBe(3);
    await flushCounters();
    expect(await count(2, 7)).toBe(3);
  });
  it("concurrent flushes do not double-write", async () => {
    for (let i = 0; i < 4; i++) incPick(3, 9);
    await Promise.all([flushCounters(), flushCounters(), flushCounters()]);
    expect(await count(3, 9)).toBe(4);
  });
  it("picks arriving during a flush are kept for the next one", async () => {
    incPick(4, 1);
    const p = flushCounters();
    incPick(4, 1);
    await p;
    await flushCounters();
    expect(await count(4, 1)).toBe(2);
  });
  it("startFlusher is idempotent and unref'd", () => {
    const spy = vi.spyOn(globalThis, "setInterval");
    startFlusher(50_000);
    startFlusher(50_000);
    expect(spy.mock.calls.length).toBeLessThanOrEqual(1);
    const t = spy.mock.results[0]?.value as { hasRef?: () => boolean } | undefined;
    if (t) expect(t.hasRef?.()).toBe(false);
    spy.mockRestore();
  });
});

describe("rateLimit", () => {
  it("allows max per window then blocks", () => {
    expect([...Array(5)].map(() => rateLimit("k", 3, 1000))).toEqual([true, true, true, false, false]);
  });
  it("resets after the window", () => {
    vi.useFakeTimers();
    expect(rateLimit("w", 1, 1000)).toBe(true);
    expect(rateLimit("w", 1, 1000)).toBe(false);
    vi.advanceTimersByTime(1001);
    expect(rateLimit("w", 1, 1000)).toBe(true);
  });
});

describe("firstDeadline", () => {
  it("keeps the first value", () => {
    expect(firstDeadline("run", 2, 1000)).toBe(1000);
    expect(firstDeadline("run", 2, 9999)).toBe(1000);
    expect(firstDeadline("run", 3, 5)).toBe(5);
  });
  it("expires after 2 h", () => {
    vi.useFakeTimers();
    expect(firstDeadline("r2", 0, 1)).toBe(1);
    vi.advanceTimersByTime(2 * 3600_000 + 1);
    expect(firstDeadline("r2", 0, 2)).toBe(2);
  });
});

describe("ipKey", () => {
  it("is a stable salted hash that does not contain the ip", () => {
    const k = ipKey("1.2.3.4");
    expect(k).toBe(ipKey("1.2.3.4"));
    expect(k).not.toContain("1.2.3.4");
    expect(k).toMatch(/^[0-9a-f]{64}$/);
    expect(ipKey("1.2.3.5")).not.toBe(k);
  });
});

describe("pruning cost", () => {
  function countVisited(fn: () => void): number {
    const orig = Map.prototype[Symbol.iterator];
    let visited = 0;
    const spy = vi.spyOn(Map.prototype, Symbol.iterator).mockImplementation(function (this: Map<unknown, unknown>) {
      const it = orig.call(this);
      return {
        next() {
          visited++;
          return it.next();
        },
        [Symbol.iterator]() {
          return this;
        },
      } as ReturnType<typeof orig>;
    });
    try {
      fn();
    } finally {
      spy.mockRestore();
    }
    return visited;
  }

  it("firstDeadline inserts with >10k live entries visit only a handful of entries", () => {
    for (let i = 0; i < 10_500; i++) firstDeadline(`big${i}`, 0, i);
    const visited = countVisited(() => {
      for (let i = 0; i < 50; i++) firstDeadline(`more${i}`, 0, i);
    });
    expect(visited).toBeLessThan(200); // ~1-2 per insert, vs 50 * 10k for a full scan
  });

  it("rateLimit inserts with >10k live keys do not scan per insert", () => {
    for (let i = 0; i < 10_500; i++) rateLimit(`bigk${i}`, 1, 60_000);
    const visited = countVisited(() => {
      for (let i = 0; i < 50; i++) rateLimit(`morek${i}`, 1, 60_000);
    });
    expect(visited).toBeLessThan(11_000 + 200); // at most one throttled sweep, never one per insert
  });

  it("expired deadlines are evicted from the front and still treated as absent", () => {
    vi.useFakeTimers();
    firstDeadline("old", 0, 1);
    vi.advanceTimersByTime(2 * 3600_000 + 1);
    expect(firstDeadline("old", 0, 7)).toBe(7);
    expect(firstDeadline("old", 0, 8)).toBe(7);
  });
});

describe("firstReceipt", () => {
  it("returns the first locked value for 2 h, then lets a new one in", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(0);
    expect(firstReceipt("fr-run", 0, () => ({ value: "a", lock: true }))).toEqual({ value: "a", replay: false });
    expect(firstReceipt("fr-run", 0, () => ({ value: "b", lock: true }))).toEqual({ value: "a", replay: true });
    expect(firstReceipt("fr-run", 1, () => ({ value: "c", lock: true })).value).toBe("c");
    vi.setSystemTime(2 * 3600_000 + 1);
    expect(firstReceipt("fr-run", 0, () => ({ value: "d", lock: true }))).toEqual({ value: "d", replay: false });
  });

  it("does not remember unlocked results", () => {
    expect(firstReceipt("fr-run2", 0, () => ({ value: "x", lock: false })).replay).toBe(false);
    expect(firstReceipt("fr-run2", 0, () => ({ value: "y", lock: true }))).toEqual({ value: "y", replay: false });
  });
});
