import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { answers, finishedRuns } from "@/db/schema";
import { LEVEL_POINTS } from "@/lib/scoring";
import { badRequest, clientIp, json, rateLimited, revealQuery } from "@/server/api";
import { ipKey, rateLimit } from "@/server/counters";
import { getDay } from "@/server/daycache";
import { pickCounts } from "@/server/stats";

const PAGE_SIZE = 100;

export async function GET(req: Request): Promise<Response> {
  if (!rateLimit(`reveal:ip:${ipKey(clientIp(req))}`, 60, 60_000)) return rateLimited();
  const q = revealQuery.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!q.success) return badRequest();
  const { day, deviceId, slot, level, page } = q.data;

  const done = await getDb()
    .select({ day: finishedRuns.day })
    .from(finishedRuns)
    .where(and(eq(finishedRuns.day, day), eq(finishedRuns.deviceId, deviceId)))
    .limit(1);
  if (done.length === 0) return json(403, { error: "forbidden" });

  const question = (await getDay(day))?.find((x) => x.slot === slot);
  if (!question) return json(404, { error: "not_found" });

  const notes = await getDb()
    .select({ id: answers.id, note: answers.gemNote })
    .from(answers)
    .where(eq(answers.versionId, question.versionId));
  const noteOf = new Map(notes.map((n) => [n.id, n.note]));

  const sorted = question.answers
    .filter((a) => !level || a.level === level)
    .sort(
      (a, b) =>
        Number(b.level === "gem") - Number(a.level === "gem") ||
        LEVEL_POINTS[b.level] - LEVEL_POINTS[a.level] ||
        a.canonical.localeCompare(b.canonical, "ru"),
    );
  const pageItems = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const counts = await pickCounts(day, pageItems.map((a) => a.id));
  return json(200, {
    answers: pageItems.map((a) => ({
      canonical: a.canonical,
      level: a.level,
      note: noteOf.get(a.id) ?? null,
      count: counts[a.id] ?? 0,
    })),
    total: sorted.length,
  });
}
