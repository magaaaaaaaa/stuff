import { brand } from "@/brand/brand";
import type { RunState } from "@/client/runState";

/**
 * TASK 9 REPLACES THIS FILE'S CONTENT with the full results screen (rank, charts, answers, share, logbook).
 * It receives the persisted run, whose `finish` field holds the /api/finish response.
 */
export function ResultsStub({ run, onPlayAgain }: { run: RunState; onPlayAgain?: () => void }) {
  const total = run.finish?.total ?? run.results.reduce((a, r) => a + r.points, 0);
  return (
    <section className="results" aria-labelledby="results-title">
      <h1 id="results-title">{brand.t.resultsTitle}</h1>
      <p>
        {brand.t.scoreLabel}: <strong data-testid="total">{total}</strong>
      </p>
      <ul>
        {run.results.map((r) => (
          <li key={r.slot}>
            {brand.t.questionOf(r.slot + 1, 7)}: {r.canonical ?? brand.t.noAnswer} ({brand.t.points(r.points)})
          </li>
        ))}
      </ul>
      {onPlayAgain ? (
        <button type="button" onClick={onPlayAgain}>
          {brand.t.playAgain}
        </button>
      ) : null}
    </section>
  );
}
