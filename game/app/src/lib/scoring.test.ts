import { describe, expect, it } from "vitest";
import { LEVELS, LEVEL_POINTS, MAX_TOTAL, rankBand } from "./scoring";

describe("scoring", () => {
  it("has the five levels and their points", () => {
    expect(LEVEL_POINTS).toEqual({ obvious: 10, solid: 30, rare: 60, deep: 85, gem: 100 });
    expect(LEVELS).toEqual(["obvious", "solid", "rare", "deep", "gem"]);
    expect(MAX_TOTAL).toBe(700);
  });
  it("maps totals to rank bands", () => {
    expect([0, 150, 151, 250, 251, 350, 351, 449, 450, 700].map(rankBand)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4,
    ]);
  });
});
