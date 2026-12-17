import { brand } from "@/brand/brand";
import type { QResult } from "@/client/runState";
import { LEVEL_POINTS } from "@/lib/scoring";

/** Points per question: seven bars scaled to the gem value, coloured by the level reached. */
export function RoundBars({ perQ, results }: { perQ: number[]; results: QResult[] }) {
  return (
    <section aria-labelledby="bars-title">
      <h2 id="bars-title">{brand.t.pointsPerQuestion}</h2>
      <ol className="round-bars" data-testid="round-bars">
        {perQ.map((pts, i) => {
          const level = results.find((r) => r.slot === i)?.level ?? null;
          return (
            <li key={i} className="round-bar" data-testid="round-bar" aria-label={brand.t.roundBarLabel(i + 1, pts)}>
              <span className="bar-fill" style={{ height: `${(pts / LEVEL_POINTS.gem) * 100}%`, background: level ? `var(--level-${level})` : "var(--muted)" }} />
              <span className="bar-pts" aria-hidden="true">{pts}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
