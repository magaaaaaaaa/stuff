import { editorT } from "@/brand/editor";
import type { QuestionType } from "@/lib/scoring";

const MIN_DISTINCT_TYPES = 4;
const MAX_PER_TYPE = 2;

/** Russian warnings for a day's question types: fewer than 4 distinct types, or more than 2 of one type. */
export function checkMix(types: QuestionType[]): string[] {
  const t = editorT.calendar;
  const warnings: string[] = [];
  const counts = new Map<QuestionType, number>();
  for (const type of types) counts.set(type, (counts.get(type) ?? 0) + 1);
  if (counts.size < MIN_DISTINCT_TYPES) warnings.push(t.fewTypes(MIN_DISTINCT_TYPES, counts.size));
  for (const [type, n] of counts) {
    if (n > MAX_PER_TYPE) warnings.push(t.tooMany(editorT.question.typeNames[type], n, MAX_PER_TYPE));
  }
  return warnings;
}

/** Consecutive fully scheduled days starting tomorrow. */
export function bufferDays(today: number, fullDays: number[]): number {
  const full = new Set(fullDays);
  let n = 0;
  while (full.has(today + 1 + n)) n++;
  return n;
}
