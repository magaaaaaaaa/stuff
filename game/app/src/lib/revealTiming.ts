import { LEVELS, type Level } from "@/lib/scoring";

const TOTAL_MS: Record<Level, number> = { obvious: 900, solid: 1500, rare: 2200, deep: 3000, gem: 4000 };
const GEM_HOLD_MS = 600;

/**
 * When each rung lights during the reveal. `steps[k]` is the ms offset of rung k (0 = obvious);
 * the last step is the end of the climb. Rungs are evenly spaced; a gem holds before its own rung.
 */
export function revealSchedule(level: Level | null): { steps: number[]; totalMs: number } {
  if (!level) return { steps: [], totalMs: 0 };
  const n = LEVELS.indexOf(level) + 1;
  const totalMs = TOTAL_MS[level];
  const hold = level === "gem" ? GEM_HOLD_MS : 0;
  const spacing = (totalMs - hold) / (n - (hold ? 1 : 0));
  const steps = Array.from({ length: n }, (_, k) => Math.round(spacing * (k + 1)));
  if (hold) steps[n - 1] = totalMs;
  return { steps, totalMs };
}
