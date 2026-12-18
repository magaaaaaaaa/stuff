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

// ---- first deadline and first receipt ----------------------------------------

/** Hard ceiling per map: a flood of fresh run ids can never grow memory past this (oldest entries go first). */
export const MAX_LOCK_ENTRIES = 500_000;

type Held<T> = { value: T; expires: number };

/** Insertion-ordered map of values that expire at their own time (the end of their day's play window). */
class Expiring<T> {
  private readonly m = new Map<string, Held<T>>();

  get size(): number {
    return this.m.size;
  }

  get(key: string, now: number): T | undefined {
    const hit = this.m.get(key);
    if (hit && now < hit.expires) return hit.value;
    if (hit) this.m.delete(key);
    return undefined;
  }

  set(key: string, value: T, expires: number, now: number): void {
    this.m.delete(key); // re-insert at the back
    // Entries of one day expire in insertion order, so expired ones sit at the front: stop at the first live one.
    for (const [k, v] of this.m) {
      if (now < v.expires) break;
      this.m.delete(k);
    }
    this.m.set(key, { value, expires });
    while (this.m.size > MAX_LOCK_ENTRIES) {
      const oldest = this.m.keys().next().value;
      if (oldest === undefined) break;
      this.m.delete(oldest);
    }
  }
}

const deadlines = new Expiring<number>();

/**
 * The first proposed deadline for (day, runId, q) wins until `expiresAt` (the close of that day's play window),
 * so reopening a question - after a reload, a sleep, hours later - cannot reset its clock.
 */
export function firstDeadline(day: number, runId: string, q: number, proposed: number, expiresAt: number): number {
  const key = `${day}:${runId}:${q}`;
  const now = Date.now();
  const hit = deadlines.get(key, now);
  if (hit !== undefined) return hit;
  deadlines.set(key, proposed, expiresAt, now);
  return proposed;
}

const receipts = new Expiring<unknown>();

/**
 * The first result issued for (day, runId, q) is remembered until `expiresAt` and returned for every later call,
 * so a question cannot be re-answered with a better guess. `make` runs synchronously (no await between the
 * lookup and the store, so concurrent guesses cannot both win) and says whether its result locks:
 * "suggest" and "rejected" results do not.
 */
export function firstReceipt<T>(
  day: number,
  runId: string,
  q: number,
  expiresAt: number,
  make: () => { value: T; lock: boolean },
): { value: T; replay: boolean } {
  const key = `${day}:${runId}:${q}`;
  const now = Date.now();
  const hit = receipts.get(key, now);
  if (hit !== undefined) return { value: hit as T, replay: true };
  const made = make();
  if (made.lock) receipts.set(key, made.value, expiresAt, now);
  return { value: made.value, replay: false };
}

// ---- per-key daily budget ------------------------------------------------------

/** True while `key` has used fewer than `max` of its budget; reading does not use any. */
export function budgetLeft(key: string, max: number): boolean {
  const w = windows.get(key);
  return !w || Date.now() - w.start >= w.windowMs || w.n < max;
}

/** Uses one unit of `key`'s budget (a fixed window of `windowMs` from the first use). */
export function spendBudget(key: string, windowMs: number): void {
  rateLimit(key, Number.MAX_SAFE_INTEGER, windowMs);
}

// ---- ip hashing ------------------------------------------------------------

export function ipKey(ip: string): string {
  return createHash("sha256").update(`${secret("IP_SALT")}:${ip}`).digest("hex");
}
