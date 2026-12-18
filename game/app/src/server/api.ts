import { z } from "zod";
import { brand } from "@/brand/brand";
import { dayNumber, dayResetAt } from "@/lib/day";
import { rateLimit, ipKey } from "@/server/counters";

import { ANSWER_MS, GRACE_MS, PREVIEW_MS, WINDOW_AFTER_RESET_MS } from "@/lib/timing";

export { ANSWER_MS, GRACE_MS, PREVIEW_MS, WINDOW_AFTER_RESET_MS };
const MAX_BODY_CHARS = 20_000;

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
export const badRequest = () => json(400, { error: "bad_request" });
export const rateLimited = () => json(429, { error: "rate_limited" });

/** Parses and validates a JSON body. Returns a 400 Response instead of throwing on any bad input. */
export async function parseBody<S extends z.ZodType>(
  req: Request,
  schema: S,
  maxChars = MAX_BODY_CHARS,
): Promise<z.infer<S> | Response> {
  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > maxChars) return badRequest();
    raw = JSON.parse(text);
  } catch {
    return badRequest();
  }
  const r = schema.safeParse(raw);
  return r.success ? r.data : badRequest();
}

export const isResponse = (v: unknown): v is Response => v instanceof Response;

export function clientIp(req: Request): string {
  const first = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first || "local";
}

/** Per-IP limit for the low-volume write endpoints; true when the caller may proceed. */
export function allowWrite(req: Request, name: string): boolean {
  return rateLimit(`w:${name}:${ipKey(clientIp(req))}`, 20, 60_000);
}

/** The public link in share texts: BRAND_URL from the environment, else the placeholder in brand.ts. */
export function brandUrl(): string {
  return process.env.BRAND_URL?.trim() || brand.url;
}

export function launchDate(): string {
  const v = process.env.LAUNCH_DATE;
  if (!v) throw new Error("LAUNCH_DATE is not set");
  return v;
}

export function currentDay(nowMs = Date.now()): number {
  return dayNumber(new Date(nowMs), launchDate());
}

/** Day 0 (practice) is always open; day >= 1 is open today, and for 30 min after its reset. */
export function dayIsOpen(day: number, nowMs = Date.now()): boolean {
  if (day === 0) return true;
  if (day < 1) return false;
  const today = currentDay(nowMs);
  if (day === today) return true;
  return day === today - 1 && nowMs < dayResetAt(day, launchDate()).getTime() + WINDOW_AFTER_RESET_MS;
}

/** When day `day` stops accepting plays: reset + 30 min. Practice (day 0) never closes; its locks are kept 24 h. */
export function windowClosesAt(day: number, nowMs = Date.now()): number {
  if (day === 0) return nowMs + 24 * 3600_000;
  return dayResetAt(day, launchDate()).getTime() + WINDOW_AFTER_RESET_MS;
}

const uuid = z.string().uuid();
const day = z.number().int().min(0).max(1_000_000);
const slot = z.number().int().min(0).max(6);

export const openBody = z.object({ day, runId: uuid, deviceId: uuid, q: slot });
export const guessBody = z.object({
  openToken: z.string().max(2000),
  deviceId: uuid,
  text: z.string().max(2000),
  allowCorrection: z.boolean(),
  confirm: z.boolean().optional(),
  final: z.boolean().optional(),
});
export const finishBody = z.object({ day, runId: uuid, deviceId: uuid, receipts: z.array(z.string().max(2000)).length(7) });
export const revealQuery = z.object({
  day: z.coerce.number().pipe(day),
  deviceId: uuid,
  slot: z.coerce.number().pipe(slot),
  level: z.enum(["obvious", "solid", "rare", "deep", "gem"]).optional(),
  page: z.coerce.number().int().min(0).max(10_000).default(0),
});
export const reportBody = z.object({ day, slot, deviceId: uuid, typed: z.string().max(200) });
export const suggestBody = z.object({ text: z.string().trim().min(1).max(300) });
export const rateBody = z.object({ day, deviceId: uuid, stars: z.number().int().min(1).max(5) });
