import { brand } from "@/brand/brand";
import { MAX_TOTAL } from "@/lib/scoring";

const BUCKET = 35;

/** Today's score distribution as plain CSS bars; the sentence is the text alternative of the picture. */
export function ScoreChart({ buckets, total, betterThan }: { buckets: number[]; total: number; betterThan: number }) {
  const mine = Math.min(buckets.length - 1, Math.floor(total / BUCKET));
  const peak = Math.max(1, ...buckets);
  return (
    <section className="score-chart" aria-labelledby="chart-title">
      <h2 id="chart-title">{brand.t.todaysScores}</h2>
      <p data-testid="better-than">{brand.t.betterThan(betterThan)}</p>
      <ol className="chart-bars" data-testid="score-chart" aria-hidden="true">
        {buckets.map((n, i) => (
          <li key={i} className={i === mine ? "chart-bar you" : "chart-bar"} data-you={i === mine ? "1" : undefined}>
            <span className="chart-fill" style={{ height: `${(n / peak) * 100}%` }} />
            {i === mine ? <span className="chart-you">{brand.t.youMarker}</span> : null}
          </li>
        ))}
      </ol>
      <p className="chart-axis" aria-hidden="true">
        <span>0</span>
        <span>{MAX_TOTAL}</span>
      </p>
    </section>
  );
}
