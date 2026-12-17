/** Latin input helpers: transliteration and wrong-keyboard-layout recovery. */

// Longest groups first so "shch" wins over "sh", "sch" over "sh", "ts" over "s".
const MULTI: [string, string][] = [
  ["shch", "щ"],
  ["sch", "щ"],
  ["sh", "ш"],
  ["ch", "ч"],
  ["zh", "ж"],
  ["kh", "х"],
  ["ts", "ц"],
  ["ya", "я"],
  ["yu", "ю"],
  ["yo", "е"],
  ["ye", "е"],
];

const SINGLE: Record<string, string> = {
  a: "а", b: "б", c: "к", d: "д", e: "е", f: "ф", g: "г", h: "х", i: "и",
  j: "й", k: "к", l: "л", m: "м", n: "н", o: "о", p: "п", q: "к", r: "р",
  s: "с", t: "т", u: "у", v: "в", w: "в", x: "кс", y: "ы", z: "з",
};

/** Transliterate Latin to Cyrillic; lowercases; other characters pass through. */
export function latinToCyrillic(s: string): string {
  const src = s.toLowerCase();
  let out = "";
  let i = 0;
  outer: while (i < src.length) {
    for (const [lat, cyr] of MULTI) {
      if (src.startsWith(lat, i)) {
        out += cyr;
        i += lat.length;
        continue outer;
      }
    }
    const ch = src[i];
    out += SINGLE[ch] ?? ch;
    i += 1;
  }
  return out;
}

const LAYOUT: Record<string, string> = {
  q: "й", w: "ц", e: "у", r: "к", t: "е", y: "н", u: "г", i: "ш", o: "щ", p: "з",
  "[": "х", "]": "ъ", a: "ф", s: "ы", d: "в", f: "а", g: "п", h: "р", j: "о",
  k: "л", l: "д", ";": "ж", "'": "э", z: "я", x: "ч", c: "с", v: "м", b: "и",
  n: "т", m: "ь", ",": "б", ".": "ю", "`": "е",
};

/**
 * Re-read text typed on a QWERTY layout as ЙЦУКЕН. Uppercase Latin maps to the
 * same lowercase Cyrillic letter; unmapped characters pass through unchanged.
 */
export function layoutSwap(s: string): string {
  let out = "";
  for (const ch of s.toLowerCase()) out += LAYOUT[ch] ?? ch;
  return out;
}
