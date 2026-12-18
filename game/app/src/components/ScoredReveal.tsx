"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { brand } from "@/brand/brand";
import type { QResult } from "@/client/runState";
import { LevelLadder } from "@/components/LevelLadder";
import { revealSchedule } from "@/lib/revealTiming";
import { LEVELS, LEVEL_POINTS } from "@/lib/scoring";

type Props = {
  result: QResult | undefined;
  /** False for reduce motion, or a run restored from storage: the final state shows at once. */
  animate: boolean;
  /** True when this question was scored in this mount: the result is announced to screen readers once. */
  announce?: boolean;
  onDone?: () => void;
  onRung?: (i: number) => void;
  /** The Next/Finish button; present from the first frame. */
  children: ReactNode;
};

/** The scored phase: the answer in its level colour at once, then a staged climb up the ladder. */
export function ScoredReveal({ result, animate, announce = false, onDone, onRung, children }: Props) {
  const level = result?.level ?? null;
  const points = result?.points ?? 0;
  const { steps, totalMs } = revealSchedule(level);
  const instant = !animate || steps.length === 0;
  const [lit, setLit] = useState(instant ? steps.length : 0);
  const [done, setDone] = useState(instant);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const doneRef = useRef(instant);
  const instantFired = useRef(false);
  const sectionRef = useRef<HTMLElement>(null);
  const [said, setSaid] = useState(false);
  const cb = useRef({ onDone, onRung });
  useEffect(() => {
    cb.current = { onDone, onRung };
  });

  const finish = useCallback((n: number) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (doneRef.current) return;
    doneRef.current = true;
    setLit(n);
    setDone(true);
    setSaid(true);
    cb.current.onDone?.();
  }, []);

  // Schedule the climb once per mount; the parent remounts this per question.
  useEffect(() => {
    if (doneRef.current) {
      // The live region starts empty and is filled here, so the instant result is announced once.
      // Deferred a tick so the update is not synchronous in the effect body.
      const t = announce ? setTimeout(() => setSaid(true), 0) : undefined;
      if (!instantFired.current) {
        instantFired.current = true;
        cb.current.onDone?.();
      } // an instant reveal still ends once, so the final cue can play
      return () => clearTimeout(t);
    }
    steps.forEach((at, k) => {
      timers.current.push(
        setTimeout(() => {
          setLit(k + 1);
          cb.current.onRung?.(k);
        }, at),
      );
    });
    timers.current.push(setTimeout(() => finish(steps.length), totalMs));
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enter/Space skip to the final state; a click on the section does the same (the button just moves on).
  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("a, input, textarea, select")) return;
      if (t && t !== document.body && !sectionRef.current?.contains(t)) return;
      e.preventDefault();
      finish(steps.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, finish, steps.length]);

  const shownPoints = done ? points : lit > 0 ? LEVEL_POINTS[LEVELS[lit - 1]] : 0;
  const answerText = result?.canonical ? brand.t.yourAnswerIs(result.canonical) : brand.t.timeUp;
  const line = level ? brand.levelLines[level] : brand.missLine;

  return (
    <section
      ref={sectionRef}
      className="scored"
      data-level={level ?? "miss"}
      data-done={done ? "1" : "0"}
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest("button")) finish(steps.length);
      }}
    >
      <p className="scored-answer" data-testid="scored-answer">
        {answerText}
      </p>
      <div className="scored-result" data-visible={done ? "1" : "0"}>
        {level ? <p className="scored-level">{brand.levelNames[level]}</p> : null}
        <p className="scored-line">{line}</p>
      </div>
      <p className={done ? "scored-points" : "scored-points sr-only"} data-testid="scored-points">
        {brand.t.points(points)}
      </p>
      {!done ? (
        <p className="scored-points scored-counter" aria-hidden="true">
          {brand.t.points(shownPoints)}
        </p>
      ) : null}
      <LevelLadder reached={level} litCount={lit} />
      <div className="sr-only" role="status" aria-live="polite">
        {said ? `${answerText}. ${level ? brand.levelNames[level] + ". " : ""}${brand.t.points(points)}` : ""}
      </div>
      {children}
    </section>
  );
}
