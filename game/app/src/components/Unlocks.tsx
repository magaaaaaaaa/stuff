import { brand } from "@/brand/brand";
import { UNLOCK_THRESHOLDS, unlocked } from "@/client/history";

/** Milestone slots (placeholder badges): open once the best streak has reached the threshold. */
export function Unlocks({ bestStreak }: { bestStreak: number }) {
  const open = new Set(unlocked(bestStreak));
  return (
    <ul className="unlocks" aria-label={brand.t.unlocksTitle}>
      {UNLOCK_THRESHOLDS.map((n, i) => (
        <li key={n} className={open.has(n) ? "unlock open" : "unlock"} data-testid="unlock" data-open={open.has(n) ? "1" : "0"}>
          <strong>{brand.unlockNames[i]}</strong> {open.has(n) ? brand.t.unlockOpened : brand.t.unlockLocked(n)}
        </li>
      ))}
    </ul>
  );
}
