/** Synthetic data for the load test: one realistically large question (>= 4,000 match keys). Not used by the dev seed. */
import type { SeedQuestion } from "../src/db/testdb";

/** Small deterministic PRNG (mulberry32), so the seed and the load test generate the same words. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ONSETS = ["б", "в", "г", "д", "з", "к", "л", "м", "н", "п", "р", "с", "т", "ф", "х", "ч", "ш", "бр", "кр", "тр", "ст", "пл"];
const VOWELS = ["а", "е", "и", "о", "у", "я"];
const ENDINGS = ["", "н", "р", "с", "т", "к"];
const FORMS = ["а", "ы", "у"];

export const BIG_ANSWERS = 1500;

/** 1,500 answers x (stem + 2 forms) = 4,500 keys; one gem; levels spread like a real, long-tailed question. */
export function bigQuestion(): SeedQuestion {
  const r = rng(20261217);
  const seen = new Set<string>();
  const answers: SeedQuestion["answers"] = [];
  while (answers.length < BIG_ANSWERS) {
    let w = "";
    const syl = 2 + Math.floor(r() * 3);
    for (let i = 0; i < syl; i++) w += ONSETS[Math.floor(r() * ONSETS.length)] + VOWELS[Math.floor(r() * VOWELS.length)];
    w += ENDINGS[Math.floor(r() * ENDINGS.length)];
    if (w.length < 5 || seen.has(w)) continue;
    const keys = [w, w + FORMS[0], w + FORMS[1]];
    if (keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    const i = answers.length;
    const level = i === 0 ? "gem" : i < 20 ? "obvious" : i < 100 ? "solid" : i < 400 ? "rare" : "deep";
    answers.push({
      canonical: w[0].toUpperCase() + w.slice(1),
      level,
      keys,
      gemNote: level === "gem" ? "Синтетический ответ для нагрузочного теста" : undefined,
    });
  }
  return { text: "Назовите синтетическую вещь (нагрузочный тест)", type: "category", answers };
}
