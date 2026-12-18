"use client";

import { useEffect, useState } from "react";
import { brand } from "@/brand/brand";
import { fetchDay } from "@/client/api";
import { clock } from "@/client/clock";
import { logbook, recordFinished } from "@/client/history";
import type { RunState } from "@/client/runState";
import { shareResult, shareText } from "@/client/share";
import { AnswerReveal } from "@/components/AnswerReveal";
import { Logbook } from "@/components/Logbook";
import { RateBox } from "@/components/RateBox";
import { RoundBars } from "@/components/RoundBars";
import { ScoreChart } from "@/components/ScoreChart";
import { SuggestBox } from "@/components/SuggestBox";
import { rankBand } from "@/lib/scoring";

const QUESTIONS = 7;

/** Time to tomorrow's round, from the server's reset instant and clock offset. */
function useResetCountdown(enabled: boolean): string | null {
  const [state, setState] = useState<{ resetAt: number; offset: number } | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      const d = await fetchDay();
      if (cancelled || !d) return;
      setState({ resetAt: d.resetAt, offset: d.offset });
      setNow(Date.now() + d.offset);
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [enabled]);
  useEffect(() => {
    if (!state) return;
    const id = setInterval(() => setNow(Date.now() + state.offset), 500);
    return () => clearInterval(id);
  }, [state]);
  return state ? clock(state.resetAt - now) : null;
}

/** The results screen (spec 5.2). Practice (day 0) gets the same screen without share, logbook and countdown. */
export function Results({ run, onPlayAgain, shareUrl }: { run: RunState; onPlayAgain?: () => void; shareUrl?: string }) {
  const { day } = run;
  const practice = day === 0;
  const finish = run.finish;
  const total = finish?.total ?? run.results.reduce((a, r) => a + r.points, 0);
  const perQ = finish?.perQ ?? Array.from({ length: QUESTIONS }, (_, i) => run.results.find((r) => r.slot === i)?.points ?? 0);
  const levels = Array.from({ length: QUESTIONS }, (_, i) => run.results.find((r) => r.slot === i)?.level ?? null);
  const band = rankBand(total);

  // Recording is idempotent per day, so the first render of a finished run (also after a reload) is the right moment.
  const [book] = useState(() => {
    if (practice) return null;
    recordFinished(day, total);
    return logbook(day);
  });

  const [shareState, setShareState] = useState<"idle" | "copied" | "failed">("idle");
  const text = shareText(day, total, levels, shareUrl);
  async function share() {
    const out = await shareResult(text);
    setShareState(out === "copied" ? "copied" : out === "failed" ? "failed" : "idle");
  }
  const countdown = useResetCountdown(!practice);
  const stats = finish?.stats;
  const pickCount = (slot: number) => finish?.picks.find((p) => p.slot === slot)?.count ?? null;

  return (
    <section className="results" aria-labelledby="results-title">
      <h1 id="results-title">{brand.t.resultsTitle}</h1>
      <p className="round-no">{brand.t.roundNumber(practice ? 0 : day)}</p>
      <p>
        {brand.t.scoreLabel}: <strong data-testid="total">{total}</strong>
      </p>
      <p data-testid="rank">
        <strong>{brand.t.rankHeading(brand.rankNames[band])}</strong>
        <br />
        <span className="muted">{brand.rankVerdicts[band]}</span>
      </p>

      {stats && stats.betterThan !== null ? (
        <ScoreChart buckets={stats.buckets} total={total} betterThan={stats.betterThan} />
      ) : stats ? (
        <p data-testid="first-players">{brand.t.firstPlayers(stats.n)}</p>
      ) : null}

      <RoundBars perQ={perQ} results={run.results} />

      {!practice ? (
        <div>
          <button type="button" onClick={() => void share()}>{brand.t.share}</button>
          {shareState === "copied" ? <p role="status">{brand.t.copied}</p> : null}
          {shareState === "failed" ? (
            <div role="status">
              <p>{brand.t.shareManual}</p>
              <textarea readOnly rows={5} value={text} aria-label={brand.t.shareBoxLabel} onFocus={(e) => e.currentTarget.select()} />
            </div>
          ) : null}
        </div>
      ) : null}

      <section aria-labelledby="answers-title">
        <h2 id="answers-title">{brand.t.answersTitle}</h2>
        <ol className="reveals">
          {Array.from({ length: QUESTIONS }, (_, slot) => (
            <AnswerReveal key={slot} day={day} slot={slot} result={run.results.find((r) => r.slot === slot)} count={pickCount(slot)} />
          ))}
        </ol>
      </section>

      {book ? <Logbook data={book} /> : null}
      {countdown ? (
        <p className="next-round">
          {brand.t.nextRoundIn}: <span data-testid="reset-countdown">{countdown}</span>
        </p>
      ) : null}
      {!practice ? <RateBox day={day} /> : null}
      <SuggestBox />

      {onPlayAgain ? (
        <button type="button" onClick={onPlayAgain}>
          {brand.t.playAgain}
        </button>
      ) : null}
    </section>
  );
}
