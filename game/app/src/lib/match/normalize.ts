/**
 * Guess normalisation. MUST stay byte-for-byte equivalent to the Python
 * normaliser (game/sidecar/app/normalize.py); both are tested against
 * game/shared/normalize-vectors.json.
 *
 * Rules, in order:
 *  1. NFC, then lowercase
 *  2. ё -> е
 *  3. delete  « » " ' „ “ ” ‚ ‘ ’ ` . , ! ? : ; ( ) [ ] { } …
 *  4. turn  - ‐ ‑ ‒ – — _ /  into a space
 *  5. collapse whitespace runs (incl. tabs, newlines, U+00A0) and trim
 *
 * Characters not covered by any rule (digits, Latin, emoji, ...) are kept
 * unchanged apart from lowercasing; the matcher simply will not find them.
 */

const DELETED = new Set([..."«»\"'„“”‚‘’`.,!?:;()[]{}…"]);
const TO_SPACE = new Set([..."-‐‑‒–—_/"]);

export function normalize(s: string): string {
  let out = "";
  for (const ch of s.normalize("NFC").toLowerCase().replace(/ё/g, "е")) {
    if (DELETED.has(ch)) continue;
    out += TO_SPACE.has(ch) ? " " : ch;
  }
  return out.replace(/\s+/g, " ").trim();
}

/** True if the string contains any Latin letter A-Z / a-z. */
export function hasLatin(s: string): boolean {
  return /[A-Za-z]/.test(s);
}

/** Number of characters excluding spaces (any whitespace), on the string as given. */
export function letterCount(s: string): number {
  return [...s.replace(/\s/g, "")].length;
}
