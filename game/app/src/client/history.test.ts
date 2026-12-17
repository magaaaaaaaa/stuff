// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { HISTORY_KEY, logbook, recordFinished, unlocked } from "./history";

beforeEach(() => localStorage.clear());

describe("logbook", () => {
  it("counts the streak back from today", () => {
    for (const [d, t] of [[1, 100], [2, 200], [3, 300], [5, 50]] as const) recordFinished(d, t);
    expect(logbook(5)).toEqual({ streak: 1, bestStreak: 3, played: 4, average: 163, best: 300 });
  });

  it("counts from yesterday while today is not played yet", () => {
    for (let d = 1; d <= 5; d++) recordFinished(d, 10 * d);
    expect(logbook(6).streak).toBe(5);
    expect(logbook(6).bestStreak).toBe(5);
  });

  it("a gap breaks the streak even when today is not played", () => {
    recordFinished(1, 10);
    recordFinished(2, 10);
    expect(logbook(5).streak).toBe(0);
    expect(logbook(5).bestStreak).toBe(2);
  });

  it("ignores practice (day 0) and invalid input", () => {
    recordFinished(0, 500);
    recordFinished(-1, 500);
    recordFinished(3, Number.NaN);
    expect(logbook(1)).toEqual({ streak: 0, bestStreak: 0, played: 0, average: 0, best: 0 });
  });

  it("recording the same day twice keeps the first score (one counted run per day)", () => {
    recordFinished(4, 100);
    recordFinished(4, 700);
    expect(logbook(4)).toMatchObject({ played: 1, best: 100 });
  });

  it("falls back to an empty logbook on corrupt storage", () => {
    localStorage.setItem(HISTORY_KEY, "{not json");
    expect(logbook(3).played).toBe(0);
    localStorage.setItem(HISTORY_KEY, JSON.stringify({ "1": "x", "2": 50, "abc": 9, "0": 9 }));
    expect(logbook(2)).toMatchObject({ played: 1, best: 50 });
    recordFinished(3, 20); // recovers and keeps working
    expect(logbook(3).played).toBe(2);
  });
});

describe("unlocked", () => {
  it("returns the thresholds reached", () => {
    expect(unlocked(14)).toEqual([5, 14]);
    expect(unlocked(4)).toEqual([]);
    expect(unlocked(150)).toEqual([5, 14, 30, 60, 100, 150]);
  });
});
