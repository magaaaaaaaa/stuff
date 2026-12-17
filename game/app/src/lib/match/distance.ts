/**
 * Bounded Damerau-Levenshtein distance, restricted variant ("optimal string
 * alignment"): insertions, deletions, substitutions and swaps of two adjacent
 * characters each cost 1, and a swapped pair is not edited again. This is
 * stricter than unrestricted Damerau-Levenshtein ("ca" -> "abc" is 3, not 2),
 * which suits typo correction: it never makes a match looser.
 *
 * Works on Unicode code points, not UTF-16 code units.
 *
 * `max` is a non-negative integer. The result is exact when it is <= max;
 * otherwise `max + 1` is returned as soon as that is certain.
 */
export function damerauLevenshtein(a: string, b: string, max: number): number {
  if (a === b) return 0;
  return boundedOsa(codePoints(a), codePoints(b), max);
}

/** A string as an array of code points (input for boundedOsa). */
export function codePoints(s: string): Int32Array {
  const out = new Int32Array(s.length);
  let n = 0;
  for (const ch of s) out[n++] = ch.codePointAt(0)!;
  return out.subarray(0, n);
}

// Reused row buffers (single-threaded, non-reentrant).
let rowA = new Int32Array(64);
let rowB = new Int32Array(64);
let rowC = new Int32Array(64);

/**
 * damerauLevenshtein on code-point arrays, for callers that precompute them.
 * Only the diagonal band |i - j| <= max is computed (cells outside it are
 * certainly > max); every value is clamped to max + 1.
 */
export function boundedOsa(x: ArrayLike<number>, y: ArrayLike<number>, max: number): number {
  const n = x.length;
  const m = y.length;
  const over = max + 1;
  if (Math.abs(n - m) > max) return over;
  if (n === 0 || m === 0) return Math.max(n, m);

  if (rowA.length < m + 2) {
    const size = 2 * (m + 2);
    rowA = new Int32Array(size);
    rowB = new Int32Array(size);
    rowC = new Int32Array(size);
  }
  let prev2 = rowA; // row i-2
  let prev = rowB; // row i-1
  let cur = rowC; // row i

  // Row 0: d[0][j] = j inside the band, a sentinel just past it.
  const hi0 = Math.min(m, max);
  for (let j = 0; j <= hi0; j++) prev[j] = j;
  if (hi0 + 1 <= m) prev[hi0 + 1] = over;

  for (let i = 1; i <= n; i++) {
    const lo = Math.max(1, i - max);
    const hi = Math.min(m, i + max);
    cur[0] = i < over ? i : over;
    if (lo > 1) cur[lo - 1] = over; // left of the band
    let rowMin = cur[0];
    const xi = x[i - 1];
    for (let j = lo; j <= hi; j++) {
      const yj = y[j - 1];
      let v = prev[j - 1] + (xi === yj ? 0 : 1);
      const del = prev[j] + 1;
      if (del < v) v = del;
      const ins = cur[j - 1] + 1;
      if (ins < v) v = ins;
      if (i > 1 && j > 1 && xi === y[j - 2] && x[i - 2] === yj) {
        const tr = prev2[j - 2] + 1;
        if (tr < v) v = tr;
      }
      if (v > over) v = over;
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (hi + 1 <= m) cur[hi + 1] = over; // right of the band, read by the next row
    // Row minima never decrease (a transposition cell is bounded below by a
    // substitution cell of the previous row), so once a row exceeds max the
    // final distance does too.
    if (rowMin > max) return over;
    const recycled = prev2;
    prev2 = prev;
    prev = cur;
    cur = recycled;
  }
  return prev[m];
}
