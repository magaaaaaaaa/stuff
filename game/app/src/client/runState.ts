import type { Level } from "@/lib/scoring";

export type QResult = { slot: number; canonical: string | null; level: Level | null; points: number };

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
