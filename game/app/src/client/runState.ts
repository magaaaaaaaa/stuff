import type { Level } from "@/lib/scoring";
import { WINDOW_AFTER_RESET_MS } from "@/lib/timing";

export type QResult = {
  slot: number;
  canonical: string | null;
  level: Level | null;
  points: number;
  /** The last text the server rejected for this slot (feeds "my answer should have counted"). */
  lastRejected?: string;
};

/** What POST /api/finish returns; persisted with the run so the results screen (Task 9) can render it. */
export type FinishResponse = {
  total: number;
  perQ: number[];
  counted: boolean;
  stats: { n: number; buckets: number[]; betterThan: number | null };
  picks: { slot: number; answerId: number; count: number }[];
};

export type RunState = {
  day: number;
  runId: string;
  slot: number;
  phase: "preview" | "answer" | "scored" | "done";
  /** Server epoch ms. The same value on every reopen of the slot. */
  deadline?: number;
  openToken?: string;
  results: QResult[];
  /** Index = slot. */
  receipts: string[];
  /** Set once /finish succeeded (phase "done"). */
  finish?: FinishResponse;
};

const key = (day: number) => `run:${day}`;

export function loadRun(day: number): RunState | null {
  try {
    const raw = JSON.parse(localStorage.getItem(key(day)) ?? "null");
    if (!raw || raw.day !== day || typeof raw.runId !== "string" || !Array.isArray(raw.results) || !Array.isArray(raw.receipts)) {
      return null;
    }
    return raw as RunState;
  } catch {
    return null;
  }
}

export function saveRun(s: RunState): void {
  localStorage.setItem(key(s.day), JSON.stringify(s));
}

export function clearRun(day: number): void {
  localStorage.removeItem(key(day));
}

/** A new run always gets a new runId: the server keys locks and deadlines by runId + slot. */
export function freshRun(day: number): RunState {
  return { day, runId: crypto.randomUUID(), slot: 0, phase: "preview", results: [], receipts: [] };
}

/**
 * The run to continue for `day` (0 = practice): its own saved run; else an unfinished run of the day before while
 * that day's 30 minute window is open (`resetAt` is the end of `day`, `serverNow` the corrected clock); else a fresh
 * run. An expired previous-day run is cleared so it can never be resumed again.
 */
export function chooseRun(day: number, resetAt: number, serverNow: number): RunState {
  const own = loadRun(day);
  if (own) return own;
  if (day >= 2) {
    const prev = loadRun(day - 1);
    if (prev && prev.phase !== "done") {
      const dayStart = resetAt - 86_400_000; // the reset of day - 1
      if (serverNow < dayStart + WINDOW_AFTER_RESET_MS) return prev;
      clearRun(prev.day);
    }
  }
  const run = freshRun(day);
  saveRun(run);
  return run;
}
