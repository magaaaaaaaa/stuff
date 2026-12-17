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
 *  5. turn whitespace into a space, collapse runs and trim
 *
 * WHITESPACE is an explicit set, NOT `\s` / Python `str.split()` (they differ):
 *   U+0009-U+000D, U+0020, U+0085, U+00A0, U+1680, U+2000-U+200A, U+2028,
 *   U+2029, U+202F, U+205F, U+3000, U+FEFF.
 * Python must copy this set. U+001C-U+001F are NOT whitespace here (Python
 * treats them as such; do not). U+200B ZERO WIDTH SPACE is deleted, not a space.
 *
 * Current behaviour, pinned by vectors: "İ" lowercases to "i" + U+0307; a
 * final Σ lowercases to ς (context-sensitive); Latin e + U+0301 composes to é.
 *
 * Characters not covered by any rule (digits, Latin, emoji, ...) are kept
 * unchanged apart from lowercasing; the matcher simply will not find them.
 */

const DELETED = new Set([..."«»\"'„“”‚‘’`.,!?:;()[]{}…"]);
const TO_SPACE = new Set([..."-‐‑‒–—_/"]);

const WHITESPACE_CLASS =
  "\\u0009-\\u000D\\u0020\\u0085\\u00A0\\u1680\\u2000-\\u200A\\u2028\\u2029\\u202F\\u205F\\u3000\\uFEFF";
const WS_RUN = new RegExp(`[${WHITESPACE_CLASS}]+`, "g");
const WS_ANY = new RegExp(`[${WHITESPACE_CLASS}]`, "g");
const ZERO_WIDTH = /\u200B/g;

export function normalize(s: string): string {
  let out = "";
  for (const ch of s.normalize("NFC").toLowerCase().replace(/ё/g, "е")) {
    if (DELETED.has(ch)) continue;
    out += TO_SPACE.has(ch) ? " " : ch;
  }
  return out.replace(ZERO_WIDTH, "").replace(WS_RUN, " ").replace(/^ | $/g, "");
}

/** True if the string contains any Latin letter A-Z / a-z. */
export function hasLatin(s: string): boolean {
  return /[A-Za-z]/.test(s);
}

/** Number of characters excluding whitespace (the set above), on the string as given. */
export function letterCount(s: string): number {
  return [...s.replace(WS_ANY, "")].length;
}
