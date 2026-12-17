export const HISTORY_KEY = "history";
/** Streak lengths that unlock a slot. */
export const UNLOCK_THRESHOLDS = [5, 14, 30, 60, 100, 150] as const;

/** day number -> total. Only real days (>= 1) with a finite total survive loading; anything else is dropped. */
function load(): Map<number, number> {
  const out = new Map<number, number>();
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "{}");
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      for (const [k, v] of Object.entries(raw)) {
        const day = Number(k);
        if (Number.isInteger(day) && day >= 1 && typeof v === "number" && Number.isFinite(v)) out.set(day, v);
      }
    }
  } catch {
    // corrupt storage: start from an empty logbook
  }
  return out;
}

/** Remembers a finished day on this device. Practice (day 0) is ignored; the first score of a day stands. */
export function recordFinished(day: number, total: number): void {
  if (!Number.isInteger(day) || day < 1 || !Number.isFinite(total)) return;
  const h = load();
  if (h.has(day)) return;
  h.set(day, total);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(Object.fromEntries(h)));
  } catch {
    // storage full or blocked: the logbook is a convenience, never fail the results screen over it
  }
}

export type Logbook = { streak: number; bestStreak: number; played: number; average: number; best: number };

/** Streak counts back from `today`, or from `today - 1` while today is not played yet. */
export function logbook(today: number): Logbook {
  const h = load();
  const days = [...h.keys()].sort((a, b) => a - b);
  let streak = 0;
  for (let d = h.has(today) ? today : today - 1; h.has(d); d--) streak++;
  let bestStreak = 0;
  let run = 0;
  days.forEach((d, i) => {
    run = i > 0 && days[i - 1] === d - 1 ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
  });
  const totals = days.map((d) => h.get(d)!);
  const sum = totals.reduce((a, b) => a + b, 0);
  return {
    streak,
    bestStreak,
    played: days.length,
    average: days.length ? Math.round(sum / days.length) : 0,
    best: days.length ? Math.max(...totals) : 0,
  };
}

/** The unlock thresholds reached with this best streak. */
export function unlocked(bestStreak: number): number[] {
  return UNLOCK_THRESHOLDS.filter((n) => bestStreak >= n);
}
