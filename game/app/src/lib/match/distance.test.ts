import { describe, expect, it } from "vitest";
import { damerauLevenshtein } from "./distance";

/** Unbounded OSA distance, written independently as a reference. */
function reference(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  const d: number[][] = Array.from({ length: x.length + 1 }, (_, i) =>
    Array.from({ length: y.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= x.length; i++) {
    for (let j = 1; j <= y.length; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[x.length][y.length];
}

describe("damerauLevenshtein", () => {
  it("is 0 for equal strings", () => {
    expect(damerauLevenshtein("", "", 0)).toBe(0);
    expect(damerauLevenshtein("айова", "айова", 2)).toBe(0);
  });

  it("counts substitutions, insertions and deletions", () => {
    expect(damerauLevenshtein("делавер", "делавэр", 2)).toBe(1);
    expect(damerauLevenshtein("калифорня", "калифорния", 2)).toBe(1);
    expect(damerauLevenshtein("калифорния", "калифорня", 2)).toBe(1);
    expect(damerauLevenshtein("", "абв", 5)).toBe(3);
    expect(damerauLevenshtein("абв", "", 5)).toBe(3);
  });

  it("counts an adjacent transposition as one edit", () => {
    expect(damerauLevenshtein("дакоат", "дакота", 2)).toBe(1);
    expect(damerauLevenshtein("ab", "ba", 1)).toBe(1);
  });

  it("is the restricted (OSA) variant: no edits inside a transposed pair", () => {
    // True Damerau-Levenshtein gives 2 here; OSA gives 3 (stricter).
    expect(damerauLevenshtein("ca", "abc", 5)).toBe(3);
  });

  it("returns max+1 once the distance exceeds max", () => {
    expect(damerauLevenshtein("северня дакоат", "северная дакота", 1)).toBe(2);
    expect(damerauLevenshtein("абвгд", "еёжзи", 2)).toBe(3);
    expect(damerauLevenshtein("а", "абвгдежз", 2)).toBe(3); // length gap alone
    expect(damerauLevenshtein("абв", "абг", 0)).toBe(1);
  });

  it("works on code points, not UTF-16 units", () => {
    expect(damerauLevenshtein("🙂", "🙃", 2)).toBe(1);
    expect(damerauLevenshtein("a🙂", "🙂a", 2)).toBe(1);
    expect(damerauLevenshtein("🙂", "", 2)).toBe(1);
  });

  it("agrees with the reference for larger bounds and longer strings (band edges)", () => {
    let seed = 99;
    const rnd = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return Math.floor((seed / 2147483647) * n);
    };
    const alphabet = [..."абв🙂"];
    const word = (len: number) => Array.from({ length: len }, () => alphabet[rnd(alphabet.length)]).join("");
    for (let k = 0; k < 3000; k++) {
      const a = word(rnd(25));
      const b = rnd(3) === 0 ? word(rnd(25)) : a.slice(0, rnd(a.length + 1)) + word(rnd(4)) + a.slice(rnd(a.length + 1));
      const max = rnd(9);
      const want = Math.min(reference(a, b), max + 1);
      expect(damerauLevenshtein(a, b, max), `${a}|${b}|${max}`).toBe(want);
    }
  });

  it("is unaffected by earlier calls with longer strings (buffer reuse)", () => {
    damerauLevenshtein("а".repeat(200), "б".repeat(200), 300);
    expect(damerauLevenshtein("дакоат", "дакота", 2)).toBe(1);
    expect(damerauLevenshtein("абв", "абв ", 0)).toBe(1);
  });

  it("agrees with an unbounded reference on random strings", () => {
    let seed = 12345;
    const rnd = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return Math.floor((seed / 2147483647) * n);
    };
    const alphabet = [..."абвг "];
    const word = () => Array.from({ length: rnd(8) }, () => alphabet[rnd(alphabet.length)]).join("");
    for (let k = 0; k < 3000; k++) {
      const a = word();
      const b = word();
      const max = rnd(4);
      const want = Math.min(reference(a, b), max + 1);
      expect(damerauLevenshtein(a, b, max), `${a}|${b}|${max}`).toBe(want);
    }
  });
});
