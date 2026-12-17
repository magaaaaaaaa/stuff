import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { hasLatin, letterCount, normalize } from "./normalize";

type Vector = { in: string; out: string; note?: string };
const vectors: Vector[] = JSON.parse(
  readFileSync(path.resolve(__dirname, "../../../../shared/normalize-vectors.json"), "utf8"),
);

describe("normalize: shared vectors", () => {
  it("has enough vectors", () => expect(vectors.length).toBeGreaterThanOrEqual(30));
  it.each(vectors.map((v, i) => [i, v] as const))("vector %i", (_i, v) => {
    expect(normalize(v.in), v.note).toBe(v.out);
  });
  it("is idempotent on every vector output", () => {
    for (const v of vectors) expect(normalize(v.out)).toBe(v.out);
  });
});

describe("normalize: examples", () => {
  it("handles dashes and spaces", () =>
    expect(normalize("  Санкт—Петербург ")).toBe("санкт петербург"));
  it("handles quotes and ё", () => expect(normalize("«Ёжик в тумане»")).toBe("ежик в тумане"));
});

describe("hasLatin", () => {
  it("detects mixed script", () => expect(hasLatin("Moskва")).toBe(true));
  it("false for Cyrillic and digits", () => {
    expect(hasLatin("москва 1")).toBe(false);
    expect(hasLatin("")).toBe(false);
  });
});

describe("letterCount", () => {
  it("excludes spaces", () => {
    expect(letterCount("нью йорк")).toBe(7);
    expect(letterCount("  ")).toBe(0);
    expect(letterCount("")).toBe(0);
  });
  it("counts other characters as one each", () => expect(letterCount("а1б")).toBe(3));
});
