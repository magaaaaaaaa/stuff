import { describe, expect, it } from "vitest";
import { bufferDays, checkMix } from "./mix";

describe("checkMix", () => {
  it("warns when one type appears more than twice", () => {
    expect(checkMix(["filter", "filter", "filter", "property", "category", "wordplay", "specialist"])).toHaveLength(1);
  });
  it("is quiet for a varied day", () => {
    expect(checkMix(["filter", "filter", "property", "property", "category", "wordplay", "specialist"])).toEqual([]);
  });
  it("warns when fewer than 4 distinct types", () => {
    const w = checkMix(["filter", "filter", "property", "property", "category", "category", "filter"]);
    expect(w.some((x) => x.includes("4"))).toBe(true);
  });
  it("gives both warnings when both rules break", () => {
    expect(checkMix(["filter", "filter", "filter", "property", "property", "category", "category"])).toHaveLength(2);
  });
});

describe("bufferDays", () => {
  it("counts consecutive full days starting tomorrow", () => {
    expect(bufferDays(10, [11, 12, 13, 15])).toBe(3);
  });
  it("is 0 when tomorrow is not full, whatever comes later", () => {
    expect(bufferDays(10, [12, 13])).toBe(0);
    expect(bufferDays(10, [])).toBe(0);
  });
  it("ignores today, the past and day 0", () => {
    expect(bufferDays(10, [0, 9, 10, 11])).toBe(1);
  });
});
