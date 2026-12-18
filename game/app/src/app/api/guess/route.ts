import { getDb } from "@/db/client";
import { practiceGuesses } from "@/db/schema";
import { match, MAX_GUESS_CHARS } from "@/lib/match/matcher";
import { signReceipt, verifyOpen } from "@/lib/receipts";
import { LEVEL_POINTS } from "@/lib/scoring";
import { clientIp, dayIsOpen, GRACE_MS, guessBody, isResponse, json, parseBody, rateLimited, windowClosesAt } from "@/server/api";
import { firstReceipt, ipKey, rateLimit } from "@/server/counters";
import { getDay } from "@/server/daycache";

type Outcome =
  | { status: "accepted"; canonical: string; level: string; points: number; receipt: string }
  | { status: "suggest"; canonical: string }
  | { status: "rejected" }
  | { status: "closed"; receipt: string };

export async function POST(req: Request): Promise<Response> {
  const b = await parseBody(req, guessBody);
  if (isResponse(b)) return b;

  const token = verifyOpen(b.openToken);
  if (!token) return json(400, { error: "bad_token" });
  if (token.deviceId !== b.deviceId) return json(403, { error: "forbidden" });

  // Limits come before any matching work.
  if (!rateLimit(`g:dev:${b.deviceId}`, 10, 1000)) return rateLimited();
  if (!rateLimit(`g:ip:${ipKey(clientIp(req))}`, 30, 1000)) return rateLimited();

  const closed = (): Outcome => ({
    status: "closed",
    receipt: signReceipt({ day: token.day, runId: token.runId, deviceId: token.deviceId, q: token.q, answerId: null, points: 0 }),
  });
  // A token for a day whose play window has closed (a laptop that slept through it) gets the closed outcome, not an
  // error, so the client stops retrying; finish then answers day_over.
  if (!dayIsOpen(token.day)) return json(200, closed());

  const questions = await getDay(token.day);
  const question = questions?.find((x) => x.slot === token.q);
  if (!question) return json(404, { error: "not_found" });

  // No await between the first-receipt lookup and its store: matching is synchronous.
  const seen = { matched: false, answerId: null as number | null };
  const { value, replay } = firstReceipt<Outcome>(token.day, token.runId, token.q, windowClosesAt(token.day), () => {
    if (Date.now() > token.deadline + GRACE_MS) return { value: closed(), lock: true };
    const m = match(question.index, b.text);
    if (m.kind === "reject") {
      seen.matched = true;
      return b.final ? { value: closed(), lock: true } : { value: { status: "rejected" }, lock: false };
    }
    if (m.kind === "correction" && b.allowCorrection && !b.confirm && !b.final) {
      return { value: { status: "suggest", canonical: m.answer.canonical }, lock: false };
    }
    seen.matched = true;
    seen.answerId = m.answer.id;
    const points = LEVEL_POINTS[m.answer.level];
    const receipt = signReceipt({ day: token.day, runId: token.runId, deviceId: token.deviceId, q: token.q, answerId: m.answer.id, points });
    return {
      value: { status: "accepted", canonical: m.answer.canonical, level: m.answer.level, points, receipt },
      lock: true,
    };
  });

  if (token.day === 0 && !replay && seen.matched) {
    try {
      await getDb().insert(practiceGuesses).values({
        versionId: question.versionId,
        typed: b.text.slice(0, MAX_GUESS_CHARS),
        answerId: seen.answerId,
      });
    } catch (e) {
      console.error("practice guess insert failed", e);
    }
  }
  return json(200, value);
}
