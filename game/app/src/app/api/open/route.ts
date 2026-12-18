import { signOpen } from "@/lib/receipts";
import { ANSWER_MS, clientIp, dayIsOpen, isResponse, json, openBody, parseBody, PREVIEW_MS, rateLimited, windowClosesAt } from "@/server/api";
import { firstDeadline, ipKey, rateLimit } from "@/server/counters";
import { getDay } from "@/server/daycache";

export async function POST(req: Request): Promise<Response> {
  if (!rateLimit(`open:ip:${ipKey(clientIp(req))}`, 120, 60_000)) return rateLimited();
  const b = await parseBody(req, openBody);
  if (isResponse(b)) return b;
  const now = Date.now();
  if (!dayIsOpen(b.day, now)) return json(409, { error: "day_over" });
  const questions = await getDay(b.day);
  // A day nobody scheduled (the buffer ran out) is told apart so the client can say so instead of retrying.
  if (!questions) return json(404, { error: "not_scheduled" });
  const question = questions.find((x) => x.slot === b.q);
  if (!question) return json(404, { error: "not_found" });
  const deadline = firstDeadline(b.day, b.runId, b.q, now + PREVIEW_MS + ANSWER_MS, windowClosesAt(b.day, now));
  const openToken = signOpen({ day: b.day, runId: b.runId, deviceId: b.deviceId, q: b.q, deadline });
  return json(200, { text: question.text, slot: b.q, deadline, openToken });
}
