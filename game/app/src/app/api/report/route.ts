import { getDb } from "@/db/client";
import { reports } from "@/db/schema";
import { allowWrite, isResponse, json, parseBody, rateLimited, reportBody } from "@/server/api";
import { getDay } from "@/server/daycache";

export async function POST(req: Request): Promise<Response> {
  const b = await parseBody(req, reportBody);
  if (isResponse(b)) return b;
  if (!allowWrite(req, "report")) return rateLimited();
  const question = (await getDay(b.day))?.find((x) => x.slot === b.slot);
  if (!question) return json(404, { error: "not_found" });
  await getDb().insert(reports).values({ day: b.day, slot: b.slot, versionId: question.versionId, typed: b.typed });
  return json(200, { ok: true });
}
