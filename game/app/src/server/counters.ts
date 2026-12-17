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

const SWEEP_EVERY_MS = 10_000;
const windows = new Map<string, { start: number; n: number; windowMs: number }>();
let lastSweep = 0;

/** Windows have varying lengths, so expired ones are swept by time (at most one full scan per 10 s). */
function sweepWindows(now: number): void {
  if (now - lastSweep < SWEEP_EVERY_MS) return;
  lastSweep = now;
  for (const [k, v] of windows) if (now - v.start >= v.windowMs) windows.delete(k);
}

/** Fixed-window counter. Returns true while the caller is within `max` hits per window. */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  let w = windows.get(key);
  if (!w || now - w.start >= windowMs) {
    sweepWindows(now);
    w = { start: now, n: 0, windowMs };
    windows.set(key, w);
  }
  w.n++;
  return w.n <= max;
}

// ---- first deadline --------------------------------------------------------

const DEADLINE_TTL_MS = 2 * 3600_000;
// Insertion-ordered with a uniform TTL, so expired entries are always at the front.
const deadlines = new Map<string, { value: number; at: number }>();

/** The first proposed deadline for (runId, q) wins for 2 h, so reopening a question cannot reset its clock. */
export function firstDeadline(runId: string, q: number, proposed: number): number {
  const key = `${runId}:${q}`;
  const now = Date.now();
  const hit = deadlines.get(key);
  if (hit && now - hit.at < DEADLINE_TTL_MS) return hit.value;
  deadlines.delete(key); // re-insert at the back
  for (const [k, v] of deadlines) {
    if (now - v.at < DEADLINE_TTL_MS) break;
    deadlines.delete(k);
  }
  deadlines.set(key, { value: proposed, at: now });
  return proposed;
}

// ---- first receipt ---------------------------------------------------------

const RECEIPT_TTL_MS = 2 * 3600_000;
const receipts = new Map<string, { value: unknown; at: number }>();

/**
 * The first result issued for (runId, q) is remembered for 2 h and returned for every later call, so a
 * question cannot be re-answered with a better guess. `make` runs synchronously (no await between the
 * lookup and the store, so concurrent guesses cannot both win) and says whether its result locks:
 * "suggest" and "rejected" results do not.
 */
export function firstReceipt<T>(
  runId: string,
  q: number,
  make: () => { value: T; lock: boolean },
): { value: T; replay: boolean } {
  const key = `${runId}:${q}`;
  const now = Date.now();
  const hit = receipts.get(key);
  if (hit && now - hit.at < RECEIPT_TTL_MS) return { value: hit.value as T, replay: true };
  receipts.delete(key);
  for (const [k, v] of receipts) {
    if (now - v.at < RECEIPT_TTL_MS) break;
    receipts.delete(k);
  }
  const made = make();
  if (made.lock) receipts.set(key, { value: made.value, at: now });
  return { value: made.value, replay: false };
}

// ---- ip hashing ------------------------------------------------------------

export function ipKey(ip: string): string {
  return createHash("sha256").update(`${secret("IP_SALT")}:${ip}`).digest("hex");
}
