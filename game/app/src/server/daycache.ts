import { asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { answers, daySlots, questions, questionVersions } from "@/db/schema";
import { buildIndex, type AnswerInfo, type QuestionIndex } from "@/lib/match/matcher";
import type { QuestionType } from "@/lib/scoring";

export type DayQuestion = {
  slot: number;
  versionId: number;
  text: string;
  type: QuestionType;
  answers: AnswerInfo[];
  index: QuestionIndex;
};

const NULL_TTL_MS = 60_000;

type Entry = { promise: Promise<DayQuestion[] | null>; nullAt?: number };
const cache = new Map<number, Entry>();

async function loadDay(day: number): Promise<DayQuestion[] | null> {
  const db = getDb();
  const slots = await db
    .select({
      slot: daySlots.slot,
      versionId: daySlots.versionId,
      text: questions.text,
      type: questions.type,
    })
    .from(daySlots)
    .innerJoin(questionVersions, eq(questionVersions.id, daySlots.versionId))
    .innerJoin(questions, eq(questions.id, questionVersions.questionId))
    .where(eq(daySlots.day, day))
    .orderBy(asc(daySlots.slot));
  if (slots.length === 0) return null;

  const ansRows = await db
    .select({
      id: answers.id,
      versionId: answers.versionId,
      canonical: answers.canonical,
      level: answers.level,
      keys: answers.keys,
    })
    .from(answers)
    .where(inArray(answers.versionId, slots.map((s) => s.versionId)))
    .orderBy(asc(answers.id));

  return slots.map((s) => {
    const mine = ansRows.filter((a) => a.versionId === s.versionId);
    const infos: AnswerInfo[] = mine.map((a) => ({ id: a.id, canonical: a.canonical, level: a.level }));
    const keys: Record<number, string[]> = {};
    for (const a of mine) keys[a.id] = a.keys;
    return {
      slot: s.slot,
      versionId: s.versionId,
      text: s.text,
      type: s.type,
      answers: infos,
      index: buildIndex(infos, keys),
    };
  });
}

/** Questions of a day in slot order, or null when the day is not scheduled. Concurrent callers share one load. */
export function getDay(day: number): Promise<DayQuestion[] | null> {
  const hit = cache.get(day);
  if (hit && (hit.nullAt === undefined || Date.now() - hit.nullAt < NULL_TTL_MS)) return hit.promise;

  const entry: Entry = { promise: undefined as unknown as Promise<DayQuestion[] | null> };
  entry.promise = loadDay(day).then(
    (res) => {
      if (res === null) entry.nullAt = Date.now();
      return res;
    },
    (err) => {
      if (cache.get(day) === entry) cache.delete(day);
      throw err;
    },
  );
  cache.set(day, entry);
  return entry.promise;
}

export function invalidateDay(day: number): void {
  cache.delete(day);
}
