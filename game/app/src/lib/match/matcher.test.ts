import { describe, expect, it } from "vitest";
import { damerauLevenshtein } from "./distance";
import { hasLatin, letterCount, normalize } from "./normalize";
import { latinToCyrillic, layoutSwap } from "./translit";
import {
  buildIndex,
  findKeyConflicts,
  match,
  MAX_GUESS_CHARS,
  type AnswerInfo,
} from "./matcher";

// "Name a US state" fixture. Keys are hand-written inflected forms (already normalised).
const STATES: AnswerInfo[] = [
  { id: 1, canonical: "Калифорния", level: "obvious" },
  { id: 2, canonical: "Делавэр", level: "rare" },
  { id: 3, canonical: "Мэн", level: "deep" },
  { id: 4, canonical: "Северная Дакота", level: "deep" },
  { id: 5, canonical: "Айова", level: "deep" },
  { id: 6, canonical: "Огайо", level: "solid" },
  { id: 7, canonical: "Юта", level: "deep" },
  { id: 8, canonical: "Гавайи", level: "gem" },
];

const STATE_KEYS: Record<number, string[]> = {
  1: ["калифорния", "калифорнии", "калифорнию", "калифорнией", "калифорнийский"],
  2: ["делавэр", "делавэра", "делавэру", "делавэром", "делавэре"],
  3: ["мэн", "мэна", "мэну", "мэном", "мэне"],
  4: ["северная дакота", "северной дакоты", "северной дакоте", "северную дакоту", "северной дакотой"],
  5: ["айова", "айовы", "айове", "айову", "айовой"],
  6: ["огайо"],
  7: ["юта", "юты", "юте", "юту", "ютой"],
  8: ["гавайи", "гавайев", "гавайям", "гавайях", "гавайские острова"],
};

const idx = buildIndex(STATES, STATE_KEYS);

describe("match: the brief's cases", () => {
  it("matches an inflected form exactly", () => {
    expect(match(idx, "калифорнии")).toEqual({ kind: "exact", answer: STATES[0] });
  });
  it("corrects 1 typo in a 9-letter guess", () => {
    expect(match(idx, "Калифорня")).toEqual({ kind: "correction", answer: STATES[0] });
  });
  it("allows no typos in a guess of 4 letters or fewer", () => {
    expect(match(idx, "Мен").kind).toBe("reject");
  });
  it("corrects 1 typo in a 7-letter rare answer", () => {
    expect(match(idx, "Делавер")).toEqual({ kind: "correction", answer: STATES[1] });
  });
  it("allows no typos against a deep/gem key of 6 letters or fewer", () => {
    expect(match(idx, "Гаваи").kind).toBe("reject");
  });
  it("corrects one transposition in a long deep answer", () => {
    expect(match(idx, "Северная Дакоат")).toEqual({ kind: "correction", answer: STATES[3] });
  });
  it("caps deep answers at 1 typo even for long guesses", () => {
    expect(match(idx, "Северня Дакоат").kind).toBe("reject");
  });
  it("rejects a layout-swapped word that is not listed", () => {
    expect(match(idx, "jhtujy").kind).toBe("reject"); // "орегон"
  });
  it("corrects a transliterated guess", () => {
    expect(match(idx, "kalifornia")).toEqual({ kind: "correction", answer: STATES[0] });
  });
  it("matches a layout-swapped guess exactly", () => {
    expect(match(idx, "rfkbajhybz")).toEqual({ kind: "exact", answer: STATES[0] });
  });
  it("rejects garbage", () => {
    expect(match(idx, "x".repeat(81)).kind).toBe("reject");
    expect(match(idx, "   ").kind).toBe("reject");
    expect(match(idx, "🙂").kind).toBe("reject");
  });
});

describe("match: typo allowance", () => {
  it("uses the guess's letter count, not the key's", () => {
    expect(match(idx, "калифорн").kind).toBe("reject"); // 8 letters → 1 typo; distance 2
  });
  it("allows 2 typos in a 9+ letter guess for non-deep answers", () => {
    expect(match(idx, "Калефорнея")).toEqual({ kind: "correction", answer: STATES[0] });
  });
  it("rejects 3 typos in a 9+ letter guess", () => {
    expect(match(idx, "Калефорнеа").kind).toBe("reject");
  });
  it("allows 1 typo at 5 letters for solid answers", () => {
    expect(match(idx, "Огаио")).toEqual({ kind: "correction", answer: STATES[5] });
    expect(match(idx, "Огайоо")).toEqual({ kind: "correction", answer: STATES[5] });
  });
  it("does not count spaces as letters", () => {
    expect(match(idx, "огай о")).toEqual({ kind: "correction", answer: STATES[5] }); // 5 letters
    expect(match(idx, "о гай").kind).toBe("reject"); // 4 letters → no typos
  });
  it("counts letters on the normalised string (zero-width chars do not add typo budget)", () => {
    // Raw "огай\u200B" has 5 non-whitespace code points; normalised "огай" has 4 → no typos.
    expect(match(idx, "огай\u200B").kind).toBe("reject");
    expect(match(idx, "огай\u200B\u200B\u200B\u200B\u200B").kind).toBe("reject");
  });
  it("caps a long deep key at 1 typo, and corrects it", () => {
    expect(match(idx, "Северной Дакте")).toEqual({ kind: "correction", answer: STATES[3] });
  });
  it("rejects a typo against a short deep key even when the guess is long enough", () => {
    expect(match(idx, "Айовв").kind).toBe("reject"); // 5 letters, key "айова" ≤6 → none
    expect(match(idx, "Аюова").kind).toBe("reject");
  });
  it("allows 1 typo against a gem key longer than 6 letters", () => {
    expect(match(idx, "Гавайах")).toEqual({ kind: "correction", answer: STATES[7] });
  });
});

describe("match: normalisation and Latin input", () => {
  it("applies normalisation before lookup", () => {
    expect(match(idx, "  «КАЛИФОРНИЯ»!  ")).toEqual({ kind: "exact", answer: STATES[0] });
    expect(match(idx, "Северная-Дакота")).toEqual({ kind: "exact", answer: STATES[3] });
    expect(match(idx, "кали\u200Bфорния")).toEqual({ kind: "exact", answer: STATES[0] });
  });
  it("recovers mixed Latin/Cyrillic input", () => {
    expect(match(idx, "Kалифорния")).toEqual({ kind: "exact", answer: STATES[0] });
    expect(match(idx, "Калифoрния")).toEqual({ kind: "exact", answer: STATES[0] }); // Latin o
    expect(match(idx, "Калифорниa")).toEqual({ kind: "correction", answer: STATES[0] }); // a→а, not я
  });
  it("transliterates exactly", () => {
    expect(match(idx, "Yuta")).toEqual({ kind: "exact", answer: STATES[6] });
    expect(match(idx, "Ajova")).toEqual({ kind: "exact", answer: STATES[4] });
  });
  it("layout-swaps using the raw punctuation keys normalise would delete", () => {
    // "э" is on the ' key, "ж" on ;, "б" on ","; "делавэр" typed on QWERTY is "ltkfd'h".
    expect(match(idx, "ltkfd'h")).toEqual({ kind: "exact", answer: STATES[1] });
  });
  it("does not run Latin conversions on Cyrillic-only input", () => {
    expect(match(idx, "мэн")).toEqual({ kind: "exact", answer: STATES[2] });
  });
});

describe("match: length and garbage", () => {
  it("exports the cap", () => expect(MAX_GUESS_CHARS).toBe(80));
  it("accepts exactly 80 raw characters and rejects 81, even if normalisation would shrink it", () => {
    const at80 = "калифорния" + " ".repeat(70);
    expect(at80.length).toBe(80);
    expect(match(idx, at80).kind).toBe("exact");
    expect(match(idx, at80 + " ").kind).toBe("reject");
  });
  it("rejects empty and punctuation-only input", () => {
    expect(match(idx, "").kind).toBe("reject");
    expect(match(idx, "«»…!?").kind).toBe("reject");
    expect(match(idx, "\u200B").kind).toBe("reject");
  });
  it("rejects odd input without throwing", () => {
    for (const g of ["\uD800", "\u0000", "🙂🙂🙂🙂🙂🙂🙂🙂🙂", "12345", "!!!x!!!", "İ", "ΣΣΣΣΣ"]) {
      expect(match(idx, g).kind).toBe("reject");
    }
    expect(match(idx, 42 as unknown as string).kind).toBe("reject");
    expect(match(idx, undefined as unknown as string).kind).toBe("reject");
  });
});

describe("match: ambiguity and collisions", () => {
  // Айова/Аймова at solid so the short-key deep/gem cap does not mask the rule.
  const amb: AnswerInfo[] = [
    { id: 1, canonical: "Айова", level: "solid" },
    { id: 2, canonical: "Аймова", level: "solid" },
  ];
  it("corrects when one answer sits at the minimum distance", () => {
    const one = buildIndex([amb[0]], { 1: ["айова"] });
    expect(match(one, "Айнова")).toEqual({ kind: "correction", answer: amb[0] });
  });
  it("rejects when two answers tie at the minimum distance", () => {
    const two = buildIndex(amb, { 1: ["айова"], 2: ["аймова"] });
    expect(match(two, "Айнова").kind).toBe("reject"); // distance 1 from both
  });
  it("prefers the strictly closer answer", () => {
    const two = buildIndex(amb, { 1: ["айова"], 2: ["аймова"] });
    expect(match(two, "Аймовы")).toEqual({ kind: "correction", answer: amb[1] }); // 1 vs 2
  });
  it("takes the global minimum across Latin candidates and rejects ties between them", () => {
    // "rjnfx": layout swap → "котач" (1 from "котан"); transliteration → "рйнфкс" (1 from "рйнфк").
    const a: AnswerInfo = { id: 1, canonical: "Котан", level: "obvious" };
    const b: AnswerInfo = { id: 2, canonical: "Рйнфк", level: "obvious" };
    expect(match(buildIndex([a], { 1: ["котан"] }), "rjnfx")).toEqual({ kind: "correction", answer: a });
    expect(match(buildIndex([b], { 2: ["рйнфк"] }), "rjnfx")).toEqual({ kind: "correction", answer: b });
    expect(match(buildIndex([a, b], { 1: ["котан"], 2: ["рйнфк"] }), "rjnfx").kind).toBe("reject");
  });
  it("prefers an exact hit on any candidate over a typo hit on another", () => {
    const a: AnswerInfo = { id: 1, canonical: "Котан", level: "obvious" };
    const b: AnswerInfo = { id: 2, canonical: "Рйнфы", level: "obvious" };
    // "rjnfy": layout swap → "котан" (exact); transliteration → "рйнфы" (exact for b too).
    const ix = buildIndex([a, b], { 1: ["котан"], 2: ["рйнфыы"] });
    expect(match(ix, "rjnfy")).toEqual({ kind: "exact", answer: a });
  });
  it("takes the lowest-points answer when candidates hit different answers exactly", () => {
    const a: AnswerInfo = { id: 1, canonical: "Котан", level: "gem" };
    const b: AnswerInfo = { id: 2, canonical: "Рйнфы", level: "solid" };
    const ix = buildIndex([a, b], { 1: ["котан"], 2: ["рйнфы"] });
    expect(match(ix, "rjnfy")).toEqual({ kind: "exact", answer: b });
  });

  const coll: AnswerInfo[] = [
    { id: 10, canonical: "Вашингтон (город)", level: "deep" },
    { id: 9, canonical: "Вашингтон", level: "solid" },
  ];
  const collIdx = buildIndex(coll, { 10: ["вашингтон"], 9: ["вашингтон", "вашингтона"] });
  it("resolves an exact key collision to the lower-points answer", () => {
    expect(match(collIdx, "Вашингтон")).toEqual({ kind: "exact", answer: coll[1] });
  });
  it("resolves a collision the same way regardless of input order", () => {
    const rev = buildIndex([...coll].reverse(), { 9: ["вашингтон"], 10: ["вашингтон"] });
    expect(match(rev, "вашингтон")).toMatchObject({ kind: "exact", answer: { id: 9 } });
  });
  it("breaks an equal-points exact collision by lowest id", () => {
    const eq = buildIndex(
      [
        { id: 4, canonical: "Б", level: "rare" },
        { id: 3, canonical: "А", level: "rare" },
      ],
      { 4: ["ключ"], 3: ["ключ"] },
    );
    expect(match(eq, "ключ")).toMatchObject({ kind: "exact", answer: { id: 3 } });
  });
  it("rejects a typo of a collided key (two answers at the minimum)", () => {
    expect(match(collIdx, "Вашингтн").kind).toBe("reject");
  });
  it("still corrects a typo of a form only one answer owns", () => {
    expect(match(collIdx, "Вашингтонна")).toMatchObject({ kind: "correction", answer: { id: 9 } });
  });
});

describe("buildIndex", () => {
  it("normalises keys defensively and ignores keys that normalise to empty", () => {
    const ix = buildIndex([{ id: 1, canonical: "Огайо", level: "solid" }], { 1: ["  ОГАЙО ", "«»"] });
    expect(match(ix, "огайо").kind).toBe("exact");
    expect(match(ix, "").kind).toBe("reject");
  });
  it("tolerates answers with no keys", () => {
    const ix = buildIndex([{ id: 1, canonical: "Огайо", level: "solid" }], {});
    expect(match(ix, "огайо").kind).toBe("reject");
  });
  it("throws on duplicate answer ids", () => {
    expect(() =>
      buildIndex(
        [
          { id: 1, canonical: "А", level: "solid" },
          { id: 1, canonical: "Б", level: "rare" },
        ],
        {},
      ),
    ).toThrow(/duplicate/i);
  });
  it("throws on keys for an unknown answer id", () => {
    expect(() => buildIndex([{ id: 1, canonical: "А", level: "solid" }], { 2: ["б"] })).toThrow(/unknown/i);
  });
});

describe("findKeyConflicts", () => {
  it("finds nothing in the clean states fixture", () => {
    expect(findKeyConflicts(idx)).toEqual([]);
  });

  it("reports identical keys and keys one edit apart, across answers only, in a stable order", () => {
    const ans: AnswerInfo[] = [
      { id: 7, canonical: "Вашингтон (город)", level: "deep" },
      { id: 3, canonical: "Вашингтон", level: "solid" },
      { id: 5, canonical: "Ява", level: "rare" },
      { id: 6, canonical: "Явка", level: "rare" },
    ];
    const ix = buildIndex(ans, {
      7: ["вашингтон", "вашингтоне"],
      3: ["вашингтон", "вашингтона"],
      5: ["ява", "яве"],
      6: ["явка", "явки"],
    });
    expect(findKeyConflicts(ix)).toEqual([
      { a: 3, b: 7, keyA: "вашингтон", keyB: "вашингтон", distance: 0 },
      { a: 3, b: 7, keyA: "вашингтон", keyB: "вашингтоне", distance: 1 },
      { a: 3, b: 7, keyA: "вашингтона", keyB: "вашингтон", distance: 1 },
      { a: 3, b: 7, keyA: "вашингтона", keyB: "вашингтоне", distance: 1 },
      { a: 5, b: 6, keyA: "ява", keyB: "явка", distance: 1 },
    ]);
  });

  it("catches transpositions and space edits; ignores pairs two edits apart", () => {
    const ans: AnswerInfo[] = [
      { id: 1, canonical: "А", level: "solid" },
      { id: 2, canonical: "Б", level: "solid" },
      { id: 3, canonical: "В", level: "solid" },
    ];
    const ix = buildIndex(ans, { 1: ["нова скотия"], 2: ["нова сктоия", "новаскотия"], 3: ["нова сотия х"] });
    expect(findKeyConflicts(ix)).toEqual([
      { a: 1, b: 2, keyA: "нова скотия", keyB: "нова сктоия", distance: 1 },
      { a: 1, b: 2, keyA: "нова скотия", keyB: "новаскотия", distance: 1 },
    ]);
  });

  it("returns the same result regardless of input order", () => {
    const ans: AnswerInfo[] = [
      { id: 1, canonical: "А", level: "solid" },
      { id: 2, canonical: "Б", level: "solid" },
      { id: 3, canonical: "В", level: "solid" },
    ];
    const keys = { 1: ["кот", "кота"], 2: ["кит", "кота"], 3: ["кто"] };
    const fwd = findKeyConflicts(buildIndex(ans, keys));
    const rev = findKeyConflicts(buildIndex([...ans].reverse(), { 3: keys[3], 2: [...keys[2]].reverse(), 1: keys[1] }));
    expect(rev).toEqual(fwd);
    expect(fwd).toEqual([
      { a: 1, b: 2, keyA: "кот", keyB: "кит", distance: 1 },
      { a: 1, b: 2, keyA: "кот", keyB: "кота", distance: 1 },
      { a: 1, b: 2, keyA: "кота", keyB: "кота", distance: 0 },
      { a: 1, b: 3, keyA: "кот", keyB: "кто", distance: 1 },
    ]);
  });
});

describe("match: review fixes (R6, R7, R8)", () => {
  it("R6: an answer excluded by its deep/gem cap still counts towards ambiguity", () => {
    const deep: AnswerInfo = { id: 1, canonical: "Абвгдеж", level: "deep" };
    const gem: AnswerInfo = { id: 2, canonical: "Абвгде", level: "gem" };
    const ix = buildIndex([deep, gem], { 1: ["абвгдеж"], 2: ["абвгде"] });
    expect(match(ix, "абвгдеи").kind).toBe("reject"); // 1 from both; gem's cap is 0
    // Without the gem answer the same guess is a correction.
    expect(match(buildIndex([deep], { 1: ["абвгдеж"] }), "абвгдеи")).toEqual({ kind: "correction", answer: deep });
  });
  it("R7: padding a guess buys no typos against a short key", () => {
    const peru: AnswerInfo = { id: 1, canonical: "Перу", level: "rare" };
    expect(match(buildIndex([peru], { 1: ["перу"] }), "перун").kind).toBe("reject");
    const del: AnswerInfo = { id: 2, canonical: "Делавэр", level: "rare" };
    expect(match(buildIndex([del], { 2: ["делавэр"] }), "делавэрии").kind).toBe("reject"); // 7-letter key → 1
    // With the 9-letter form "делавэром" listed, "делавэрии" is 2 substitutions from an
    // equally long key, which R7 allows.
    expect(match(idx, "делавэрии")).toEqual({ kind: "correction", answer: STATES[1] });
  });
  it("R7: transliteration that lengthens the guess buys no typos", () => {
    const a: AnswerInfo = { id: 1, canonical: "Кскскска", level: "rare" };
    expect(match(buildIndex([a], { 1: ["кскскска"] }), "xxxx").kind).toBe("reject"); // → "кскскскс"
  });
  it("R7: the key's own letter count also limits typos", () => {
    const a: AnswerInfo = { id: 1, canonical: "Огайо", level: "solid" };
    const ix = buildIndex([a], { 1: ["огайо"] });
    expect(match(ix, "огайоии").kind).toBe("reject"); // 7 letters → 1, key 5 → 1; distance 2
    expect(match(ix, "огайои")).toEqual({ kind: "correction", answer: a });
  });
  it("R8: the literal guess wins an exact hit over its transliteration", () => {
    const latin: AnswerInfo = { id: 1, canonical: "Wi-Fi", level: "rare" };
    const cyr: AnswerInfo = { id: 2, canonical: "Ви Фи", level: "obvious" };
    const ix = buildIndex([latin, cyr], { 1: ["wi fi"], 2: ["ви фи"] });
    expect(match(ix, "Wi-Fi")).toEqual({ kind: "exact", answer: latin });
    expect(match(ix, "ви-фи")).toEqual({ kind: "exact", answer: cyr });
    // Without a literal hit, the transliteration is still tried.
    expect(match(buildIndex([cyr], { 2: ["ви фи"] }), "Wi-Fi")).toEqual({ kind: "exact", answer: cyr });
  });
});

describe("match: agrees with a brute-force reference (no buckets, no pruning)", () => {
  const PTS = { obvious: 10, solid: 30, rare: 60, deep: 85, gem: 100 } as const;
  const allow = (letters: number) => (letters <= 4 ? 0 : letters <= 8 ? 1 : 2);

  /** The rules written out directly, with exact distances over every key. */
  function bruteForce(answers: AnswerInfo[], keys: Record<number, string[]>, raw: string): string {
    if (raw.length > 80) return "reject";
    const n = normalize(raw);
    if (n === "") return "reject";
    const cands = [n];
    if (hasLatin(raw)) cands.push(normalize(latinToCyrillic(n)), normalize(layoutSwap(raw)));
    const all = answers.flatMap((a) => (keys[a.id] ?? []).map((k) => ({ k: normalize(k), a })));
    const lowest = (hits: AnswerInfo[]) =>
      [...hits].sort((x, y) => PTS[x.level] - PTS[y.level] || x.id - y.id)[0];
    // R8: literal first, then the conversions.
    const literal = all.filter((e) => e.k === n).map((e) => e.a);
    if (literal.length) return `exact:${lowest(literal).id}`;
    const converted = all.filter((e) => e.k !== "" && cands.slice(1).includes(e.k)).map((e) => e.a);
    if (converted.length) return `exact:${lowest(converted).id}`;
    // R6 + R7.
    const hits: { d: number; id: number; ok: boolean }[] = [];
    for (const c of cands) {
      if (c === "") continue;
      const gl = Math.min(letterCount(n), letterCount(c));
      for (const { k, a } of all) {
        if (k === "") continue;
        const kl = letterCount(k);
        const base = Math.min(allow(gl), allow(kl));
        const d = damerauLevenshtein(c, k, 50);
        if (d > base) continue;
        const cap = a.level === "deep" || a.level === "gem" ? (kl <= 6 ? 0 : 1) : Infinity;
        hits.push({ d, id: a.id, ok: d <= cap });
      }
    }
    if (!hits.length) return "reject";
    const min = Math.min(...hits.map((h) => h.d));
    const atMin = hits.filter((h) => h.d === min);
    const ids = new Set(atMin.map((h) => h.id));
    if (ids.size !== 1) return "reject";
    return atMin.some((h) => h.ok) ? `correction:${atMin[0].id}` : "reject";
  }

  it("on random guesses: Cyrillic, layout-swapped Latin and mixed homoglyphs", () => {
    let seed = 777;
    const rnd = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return Math.floor((seed / 2147483647) * n);
    };
    const toQwerty = new Map<string, string>();
    for (const ch of "qwertyuiop[]asdfghjkl;'zxcvbnm,.") toQwerty.set(layoutSwap(ch), ch);
    const alphabet = [..."аеиоклмнрст "];
    const levels = ["obvious", "solid", "rare", "deep", "gem"] as const;
    const mutate = (s: string) => {
      const c = [...s];
      for (let e = rnd(4); e > 0; e--) {
        const p = rnd(c.length + 1);
        const op = rnd(4);
        if (op === 0) c.splice(p, 0, alphabet[rnd(alphabet.length)]);
        else if (op === 1 && c.length) c.splice(Math.min(p, c.length - 1), 1);
        else if (op === 2 && c.length) c[Math.min(p, c.length - 1)] = alphabet[rnd(alphabet.length)];
        else if (p + 1 < c.length) [c[p], c[p + 1]] = [c[p + 1], c[p]];
      }
      return c.join("").replace(/ +/g, " ").trim();
    };
    const latinize = (s: string) => {
      const mode = rnd(6);
      if (mode <= 1) return [...s].map((ch) => toQwerty.get(ch) ?? ch).join(""); // wrong layout
      if (mode === 2) return s.replace(/[аеокс]/, (ch) => ({ а: "a", е: "e", о: "o", к: "k", с: "c" })[ch]!);
      return s;
    };
    const word = () =>
      Array.from({ length: 3 + rnd(9) }, () => alphabet[rnd(alphabet.length - 1)]).join("");
    let corrections = 0;
    let exacts = 0;
    for (let round = 0; round < 40; round++) {
      const answers: AnswerInfo[] = Array.from({ length: 12 }, (_, i) => ({
        id: i + 1,
        canonical: `a${i}`,
        level: levels[rnd(5)],
      }));
      // A third of the keys are one edit from an earlier key (often another answer's),
      // so near-ties across answers, including capped deep/gem ones, are common.
      const keys: Record<number, string[]> = {};
      const made: string[] = [];
      const oneEdit = (k: string) => {
        const c = [...k];
        const p = rnd(c.length);
        if (rnd(2)) c[p] = alphabet[rnd(alphabet.length - 1)];
        else c.splice(p, 0, alphabet[rnd(alphabet.length - 1)]);
        return c.join("");
      };
      for (const a of answers) {
        keys[a.id] = Array.from({ length: 1 + rnd(3) }, () => {
          const k = made.length && rnd(3) === 0 ? oneEdit(made[rnd(made.length)]) : word();
          made.push(k);
          return k;
        });
      }
      const ix = buildIndex(answers, keys);
      const pool = Object.values(keys).flat();
      for (let g = 0; g < 100; g++) {
        const guess = latinize(mutate(pool[rnd(pool.length)]));
        const r = match(ix, guess);
        const got = r.kind === "reject" ? "reject" : `${r.kind}:${r.answer.id}`;
        if (r.kind === "correction") corrections++;
        if (r.kind === "exact") exacts++;
        expect(got, JSON.stringify(guess)).toBe(bruteForce(answers, keys, guess));
      }
    }
    // The sample must actually exercise both outcomes.
    expect(corrections).toBeGreaterThan(200);
    expect(exacts).toBeGreaterThan(200);
  });
});
