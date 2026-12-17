import { signOpen } from "@/lib/receipts";
import { ANSWER_MS, dayIsOpen, isResponse, json, openBody, parseBody, PREVIEW_MS } from "@/server/api";
import { firstDeadline } from "@/server/counters";
import { getDay } from "@/server/daycache";

export async function POST(req: Request): Promise<Response> {
  const b = await parseBody(req, openBody);
  if (isResponse(b)) return b;
  const now = Date.now();
  if (!dayIsOpen(b.day, now)) return json(409, { error: "day_over" });
  const questions = await getDay(b.day);
  const question = questions?.find((x) => x.slot === b.q);
  if (!question) return json(404, { error: "not_found" });
  const deadline = firstDeadline(b.runId, b.q, now + PREVIEW_MS + ANSWER_MS);
  const openToken = signOpen({ day: b.day, runId: b.runId, deviceId: b.deviceId, q: b.q, deadline });
  return json(200, { text: question.text, slot: b.q, deadline, openToken });
}
