import { getDb } from "@/db/client";
import { finishedRuns } from "@/db/schema";
import { verifyReceipt } from "@/lib/receipts";
import { dayIsOpen, finishBody, isResponse, json, badRequest, parseBody } from "@/server/api";
import { incPick } from "@/server/counters";
import { betterThan, getDayStats, invalidateStats, MIN_RUNS, pickCounts } from "@/server/stats";

export async function POST(req: Request): Promise<Response> {
  const b = await parseBody(req, finishBody);
  if (isResponse(b)) return b;
  if (!dayIsOpen(b.day)) return json(409, { error: "day_over" });

  // Exactly one valid receipt per slot 0..6, all for this day, run and device.
  const perQ: number[] = Array(7).fill(0);
  const answerIds: number[] = Array(7).fill(0); // 0 = no answer (ids start at 1)
  const seen = new Set<number>();
  for (const t of b.receipts) {
    const r = verifyReceipt(t);
    if (!r || r.day !== b.day || r.runId !== b.runId || r.deviceId !== b.deviceId || r.q < 0 || r.q > 6 || seen.has(r.q)) return badRequest();
    seen.add(r.q);
    perQ[r.q] = r.points;
    answerIds[r.q] = r.answerId ?? 0;
  }
  const total = perQ.reduce((a, c) => a + c, 0);

  const inserted = await getDb()
    .insert(finishedRuns)
    .values({ day: b.day, deviceId: b.deviceId, runId: b.runId, total, perQ, answerIds })
    .onConflictDoNothing()
    .returning({ day: finishedRuns.day });
  const counted = inserted.length > 0;

  // Read the counts before adding this run's own picks (they are still in memory), then add them by hand.
  const ids = answerIds.filter((id) => id > 0);
  const counts = await pickCounts(b.day, ids);
  if (counted) for (const id of ids) incPick(b.day, id);
  const picks = answerIds.flatMap((answerId, slot) =>
    answerId > 0 ? [{ slot, answerId, count: (counts[answerId] ?? 0) + (counted ? 1 : 0) }] : [],
  );

  let stats = await getDayStats(b.day);
  if (counted && stats.n < MIN_RUNS) {
    // Only while the day is small: keeps "one of the first players" and the 50-run threshold prompt, and
    // costs at most ~50 extra group-by queries per day. Above that the 30 s cache is left alone.
    invalidateStats(b.day);
    stats = await getDayStats(b.day);
  }
  return json(200, {
    total,
    perQ,
    counted,
    stats: { n: stats.n, buckets: stats.buckets, betterThan: betterThan(stats, total) },
    picks,
  });
}
