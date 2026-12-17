import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { pickCounts } from "@/db/schema";
import { secret } from "@/lib/secrets";

// ---- pick counters ---------------------------------------------------------

let pending = new Map<string, number>(); // "day:answerId" -> picks
let flushing: Promise<void> | null = null;

export function incPick(day: number, answerId: number): void {
  const k = `${day}:${answerId}`;
  pending.set(k, (pending.get(k) ?? 0) + 1);
}

async function doFlush(): Promise<void> {
  if (pending.size === 0) return;
  const batch = pending;
  pending = new Map();
  try {
    const values = [...batch].map(([k, count]) => {
      const [day, answerId] = k.split(":").map(Number);
      return { day, answerId, count };
    });
    await getDb()
      .insert(pickCounts)
      .values(values)
      .onConflictDoUpdate({
        target: [pickCounts.day, pickCounts.answerId],
        set: { count: sql`${pickCounts.count} + excluded.count` },
      });
  } catch (err) {
    for (const [k, n] of batch) pending.set(k, (pending.get(k) ?? 0) + n);
    throw err;
  }
}

/** Writes pending picks. Concurrent calls share one write; a failed write puts the picks back. */
export function flushCounters(): Promise<void> {
  if (flushing) return flushing;
  const p = doFlush().finally(() => {
    if (flushing === p) flushing = null;
  });
  flushing = p;
  return p;
}

let flusher: ReturnType<typeof setInterval> | undefined;

export function startFlusher(ms = 5000): void {
  if (flusher) return;
  flusher = setInterval(() => {
    flushCounters().catch((e) => console.error("counter flush failed", e));
  }, ms);
  flusher.unref();
}

// ---- rate limit ------------------------------------------------------------

const SWEEP_AT = 10_000;
const windows = new Map<string, { start: number; n: number; windowMs: number }>();

function sweep<T>(map: Map<string, T>, expired: (v: T, now: number) => boolean): void {
  if (map.size < SWEEP_AT) return;
  const now = Date.now();
  for (const [k, v] of map) if (expired(v, now)) map.delete(k);
}

/** Fixed-window counter. Returns true while the caller is within `max` hits per window. */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  let w = windows.get(key);
  if (!w || now - w.start >= windowMs) {
    sweep(windows, (v, t) => t - v.start >= v.windowMs);
    w = { start: now, n: 0, windowMs };
    windows.set(key, w);
  }
  w.n++;
  return w.n <= max;
}

// ---- first deadline --------------------------------------------------------

const DEADLINE_TTL_MS = 2 * 3600_000;
const deadlines = new Map<string, { value: number; at: number }>();

/** The first proposed deadline for (runId, q) wins for 2 h, so reopening a question cannot reset its clock. */
export function firstDeadline(runId: string, q: number, proposed: number): number {
  const key = `${runId}:${q}`;
  const now = Date.now();
  const hit = deadlines.get(key);
  if (hit && now - hit.at < DEADLINE_TTL_MS) return hit.value;
  sweep(deadlines, (v, t) => t - v.at >= DEADLINE_TTL_MS);
  deadlines.set(key, { value: proposed, at: now });
  return proposed;
}

// ---- ip hashing ------------------------------------------------------------

export function ipKey(ip: string): string {
  return createHash("sha256").update(`${secret("IP_SALT")}:${ip}`).digest("hex");
}
