/**
 * Server-side answer matcher: is a guess an exact answer, a typo of exactly one
 * answer, or neither? This is the fairness core of the game, so every rule
 * errs towards rejecting.
 *
 * Rules (global constraints + Task 4 brief):
 *  - A raw guess longer than MAX_GUESS_CHARS (UTF-16 code units, i.e. JS
 *    `string.length`) is rejected before any work; so is a guess that is empty
 *    after normalising.
 *  - Candidates: normalize(guess); if the raw guess has a Latin letter, also
 *    normalize(latinToCyrillic(normalized)) and normalize(layoutSwap(raw)).
 *    The layout swap reads the RAW guess because normalize deletes keys that
 *    carry Cyrillic letters on ЙЦУКЕН ( [ ] ; ' , . ` ).
 *  - Exact pass (R8): the literal normalised guess first; only if it hits
 *    nothing, the transliteration / layout-swap candidates. If several answers
 *    are hit (shared key, or different conversions), the lowest-points answer
 *    wins; ties go to the lowest id.
 *  - Typo pass (only if nothing matched exactly), restricted Damerau-
 *    Levenshtein. allow(n) = 0 for 1-4 letters, 1 for 5-8, 2 for 9+ (letters =
 *    code points of the normalised string, whitespace excluded).
 *    R7: for a (candidate, key) pair the base allowance is
 *      min(allow(guessLetters), allow(keyLetters)),
 *    guessLetters = min(letters of the normalised guess, letters of the
 *    candidate), so neither padding the guess nor a lengthening
 *    transliteration ("xxxx" -> "кскскскс") buys typos.
 *    R6: the minimum distance and the answer ids at it are taken over ALL
 *    pairs within their base allowance, across candidates. It is a correction
 *    only if exactly one answer id sits at the minimum AND, for some key of
 *    that answer at the minimum, the level cap allows that distance (deep/gem
 *    key: at most 1, and 0 if the key has <= 6 letters). So an answer that its
 *    cap excludes still makes a tie ambiguous, and a key shared by two answers
 *    never yields a correction (approval blocks such collisions anyway, see
 *    findKeyConflicts).
 */
import { LEVEL_POINTS, type Level } from "../scoring";
import { boundedOsa, codePoints } from "./distance";
import { hasLatin, letterCount, normalize } from "./normalize";
import { latinToCyrillic, layoutSwap } from "./translit";

export const MAX_GUESS_CHARS = 80;

export type AnswerInfo = { id: number; canonical: string; level: Level };

export type MatchResult =
  | { kind: "exact"; answer: AnswerInfo }
  | { kind: "correction"; answer: AnswerInfo }
  | { kind: "reject" };

type KeyEntry = {
  key: string;
  chars: Int32Array;
  letters: number;
  answer: AnswerInfo;
  /** Most typos a correction to this key may contain because of its level (R6). */
  cap: number;
};

declare const indexBrand: unique symbol;

/** Opaque prebuilt lookup structure for one question. Build once, match many. */
export type QuestionIndex = { readonly [indexBrand]: true };

type IndexData = {
  /** Normalised key -> preferred answer (lowest points, then lowest id). */
  exact: Map<string, AnswerInfo>;
  /** Letter count -> distinct (key, answer) entries, sorted by key then answer id. */
  buckets: Map<number, KeyEntry[]>;
};

const REJECT: MatchResult = { kind: "reject" };

function data(index: QuestionIndex): IndexData {
  return index as unknown as IndexData;
}

/** Lower is preferred: fewer points, then lower id. */
function prefer(a: AnswerInfo, b: AnswerInfo): AnswerInfo {
  const pa = LEVEL_POINTS[a.level];
  const pb = LEVEL_POINTS[b.level];
  if (pa !== pb) return pa < pb ? a : b;
  return a.id <= b.id ? a : b;
}

/** Typos a string of this many letters may contain or absorb (allow() above). */
function allowance(letters: number): number {
  if (letters <= 4) return 0;
  if (letters <= 8) return 1;
  return 2;
}

/** Typos a key may absorb because of its level (Infinity = no extra cap). */
function keyCap(level: Level, letters: number): number {
  if (level === "deep" || level === "gem") return letters <= 6 ? 0 : 1;
  return Infinity;
}

/**
 * Build the index. `keys` maps answer id -> already-normalised match keys (all
 * forms of the answer and its aliases). Keys are re-normalised defensively
 * (idempotent for well-formed keys) and dropped if empty. Throws on a
 * duplicate answer id or on keys for an id that is not in `answers`.
 */
export function buildIndex(answers: AnswerInfo[], keys: Record<number, string[]>): QuestionIndex {
  const byId = new Map<number, AnswerInfo>();
  for (const a of answers) {
    if (byId.has(a.id)) throw new Error(`buildIndex: duplicate answer id ${a.id}`);
    byId.set(a.id, a);
  }

  const exact = new Map<string, AnswerInfo>();
  const entries: KeyEntry[] = [];
  const seen = new Set<string>();
  for (const [idText, list] of Object.entries(keys)) {
    const id = Number(idText);
    const answer = byId.get(id);
    if (!answer) throw new Error(`buildIndex: keys for unknown answer id ${idText}`);
    for (const raw of list) {
      const key = normalize(raw);
      if (key === "") continue;
      const pairId = `${id}\u0000${key}`;
      if (seen.has(pairId)) continue;
      seen.add(pairId);
      const held = exact.get(key);
      exact.set(key, held ? prefer(held, answer) : answer);
      const letters = letterCount(key);
      entries.push({ key, chars: codePoints(key), letters, answer, cap: keyCap(answer.level, letters) });
    }
  }

  entries.sort((p, q) => compareStrings(p.key, q.key) || p.answer.id - q.answer.id);
  const buckets = new Map<number, KeyEntry[]>();
  for (const e of entries) {
    const bucket = buckets.get(e.letters);
    if (bucket) bucket.push(e);
    else buckets.set(e.letters, [e]);
  }

  const built: IndexData = { exact, buckets };
  return built as unknown as QuestionIndex;
}

function candidatesFor(raw: string, normalized: string): string[] {
  const out = [normalized];
  if (hasLatin(raw)) {
    for (const c of [normalize(latinToCyrillic(normalized)), normalize(layoutSwap(raw))]) {
      if (c !== "" && !out.includes(c)) out.push(c);
    }
  }
  return out;
}

export function match(index: QuestionIndex, guess: string): MatchResult {
  if (typeof guess !== "string" || guess.length > MAX_GUESS_CHARS) return REJECT;
  const normalized = normalize(guess);
  if (normalized === "") return REJECT;

  const { exact, buckets } = data(index);
  const candidates = candidatesFor(guess, normalized);

  const literal = exact.get(normalized);
  if (literal) return { kind: "exact", answer: literal };
  let converted: AnswerInfo | undefined;
  for (let i = 1; i < candidates.length; i++) {
    const hit = exact.get(candidates[i]);
    if (hit) converted = converted ? prefer(converted, hit) : hit;
  }
  if (converted) return { kind: "exact", answer: converted };

  const guessLetters = letterCount(normalized);
  let best = Infinity;
  // Answers with some pair at `best`, and those whose cap allows `best` for some such pair.
  const atBest = new Map<number, AnswerInfo>();
  const allowedAtBest = new Set<number>();
  for (const c of candidates) {
    const letters = letterCount(c);
    const guessAllow = allowance(Math.min(guessLetters, letters));
    if (guessAllow === 0) continue;
    const chars = codePoints(c);
    // An edit changes the letter count by at most 1, and no pair's allowance
    // exceeds guessAllow, so keys outside this window can never be in range.
    for (let len = letters - guessAllow; len <= letters + guessAllow; len++) {
      const bucket = buckets.get(len);
      if (!bucket) continue;
      const base = Math.min(guessAllow, allowance(len));
      if (base === 0) continue;
      for (const e of bucket) {
        const limit = Math.min(base, best);
        const d = boundedOsa(chars, e.chars, limit);
        if (d > limit) continue;
        if (d < best) {
          best = d;
          atBest.clear();
          allowedAtBest.clear();
        }
        atBest.set(e.answer.id, e.answer);
        if (d <= e.cap) allowedAtBest.add(e.answer.id);
      }
    }
  }
  if (atBest.size !== 1) return REJECT;
  const [[id, answer]] = atBest;
  return allowedAtBest.has(id) ? { kind: "correction", answer } : REJECT;
}

export type KeyConflict = { a: number; b: number; keyA: string; keyB: string; distance: 0 | 1 };

/**
 * Pairs of keys belonging to different answers that are identical or one
 * edit apart (restricted Damerau-Levenshtein). For the editor: identical keys
 * must be resolved before approval; near keys are worth a look. Only keys
 * whose letter counts differ by <= 1 are compared (exact, since one edit
 * changes the letter count by at most 1).
 *
 * Each pair appears once with a < b (answer ids); keyA belongs to a. Sorted by
 * a, b, keyA, keyB (code-unit order), so output is deterministic.
 */
export function findKeyConflicts(index: QuestionIndex): KeyConflict[] {
  const { buckets } = data(index);
  const out: KeyConflict[] = [];
  const add = (p: KeyEntry, q: KeyEntry) => {
    if (p.answer.id === q.answer.id) return;
    const d = p.key === q.key ? 0 : boundedOsa(p.chars, q.chars, 1);
    if (d > 1) return;
    const [lo, hi] = p.answer.id < q.answer.id ? [p, q] : [q, p];
    out.push({ a: lo.answer.id, b: hi.answer.id, keyA: lo.key, keyB: hi.key, distance: d as 0 | 1 });
  };

  for (const [len, bucket] of buckets) {
    for (let i = 0; i < bucket.length; i++) {
      for (let j = i + 1; j < bucket.length; j++) add(bucket[i], bucket[j]);
    }
    const next = buckets.get(len + 1);
    if (next) for (const p of bucket) for (const q of next) add(p, q);
  }

  out.sort(
    (p, q) =>
      p.a - q.a || p.b - q.b || compareStrings(p.keyA, q.keyA) || compareStrings(p.keyB, q.keyB),
  );
  return out;
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
