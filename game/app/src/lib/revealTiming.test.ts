import { describe, expect, it } from "vitest";
import { LEVELS } from "./scoring";
import { revealSchedule } from "./revealTiming";

describe("revealSchedule", () => {
  it("is empty for a miss", () => {
    expect(revealSchedule(null)).toEqual({ steps: [], totalMs: 0 });
  });
  it("uses the agreed total per level", () => {
    expect(revealSchedule("obvious").totalMs).toBe(900);
    expect(revealSchedule("solid").totalMs).toBe(1500);
    expect(revealSchedule("rare").totalMs).toBe(2200);
    expect(revealSchedule("deep").totalMs).toBe(3000);
    expect(revealSchedule("gem").totalMs).toBe(4000);
  });
  it("lights one rung per level passed", () => {
    LEVELS.forEach((l, i) => expect(revealSchedule(l).steps).toHaveLength(i + 1));
  });
  it("gem holds at least 600 ms before its own rung", () => {
    const { steps } = revealSchedule("gem");
    expect(steps).toHaveLength(5);
    expect(steps[4]).toBeGreaterThanOrEqual(steps[3] + 600);
  });
  it("has strictly increasing steps within the total", () => {
    for (const l of LEVELS) {
      const { steps, totalMs } = revealSchedule(l);
      steps.forEach((s, k) => {
        expect(s).toBeGreaterThan(k === 0 ? 0 : steps[k - 1]);
        expect(s).toBeLessThanOrEqual(totalMs);
      });
    }
  });
});
