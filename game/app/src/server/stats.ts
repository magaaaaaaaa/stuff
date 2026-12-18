import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb, rows } from "@/db/client";
import { pickCounts as pickCountsTable } from "@/db/schema";

export type DayStats = { n: number; buckets: number[] };

const BUCKETS = 20;
const BUCKET_SIZE = 35;
export const MIN_RUNS = 50;
const TTL_MS = 30_000;

type Entry = { promise: Promise<DayStats>; at: number };
const cache = new Map<number, Entry>();

async function loadStats(day: number): Promise<DayStats> {
  const res = await getDb().execute(
    sql`select least(${BUCKETS - 1}, total / ${BUCKET_SIZE})::int as b, count(*)::int as c
        from finished_runs where day = ${day} and counted group by 1`,
  );
  const buckets = Array<number>(BUCKETS).fill(0);
  let n = 0;
  for (const r of rows<{ b: number; c: number }>(res)) {
    const b = Math.min(BUCKETS - 1, Math.max(0, Number(r.b)));
    buckets[b] += Number(r.c);
    n += Number(r.c);
  }
  return { n, buckets };
}

export function getDayStats(day: number): Promise<DayStats> {
  const hit = cache.get(day);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.promise;
  const entry: Entry = { promise: loadStats(day), at: Date.now() };
  entry.promise.catch(() => {
    if (cache.get(day) === entry) cache.delete(day);
  });
  cache.set(day, entry);
  return entry.promise;
}

export function invalidateStats(day: number): void {
  cache.delete(day);
}

/** Percentage of runs in strictly lower buckets, rounded down; null under 50 runs. */
export function betterThan(s: DayStats, score: number): number | null {
  if (s.n < MIN_RUNS) return null;
  const b = Math.min(BUCKETS - 1, Math.max(0, Math.floor(score / BUCKET_SIZE)));
  let lower = 0;
  for (let i = 0; i < b; i++) lower += s.buckets[i];
  return Math.floor((100 * lower) / s.n);
}

export async function pickCounts(day: number, answerIds: number[]): Promise<Record<number, number>> {
  if (answerIds.length === 0) return {};
  const found = await getDb()
    .select({ answerId: pickCountsTable.answerId, count: pickCountsTable.count })
    .from(pickCountsTable)
    .where(and(eq(pickCountsTable.day, day), inArray(pickCountsTable.answerId, answerIds)));
  const out: Record<number, number> = {};
  for (const r of found) out[r.answerId] = Number(r.count);
  return out;
}
