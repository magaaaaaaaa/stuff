"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { brand } from "@/brand/brand";
import { fetchDay, isPermanentError, postJson } from "@/client/api";
import { getDeviceId } from "@/client/device";
import { chooseRun, clearRun, freshRun, saveRun, type FinishResponse, type RunState } from "@/client/runState";
import { createSound, type Cue } from "@/client/sound";
import { useSettings } from "@/client/useSettings";
import { Countdown } from "@/components/Countdown";
import { Results } from "@/components/Results";
import { ScoredReveal } from "@/components/ScoredReveal";
import { ANSWER_MS, PREVIEW_MS } from "@/lib/timing";
import { LEVELS, type Level } from "@/lib/scoring";

const QUESTIONS_PER_DAY = 7;

type Boot =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "soon" }
  | { kind: "noRound" }
  | { kind: "ready"; day: number; offset: number; url?: string };

type GuessResponse =
  | { status: "accepted"; canonical: string; level: Level; points: number; receipt: string }
  | { status: "suggest"; canonical: string }
  | { status: "rejected" }
  | { status: "closed"; receipt: string };

type Notice = { kind: "rejected" | "error" | "dayOver"; text: string };

export function QuestionRound({ practice = false }: { practice?: boolean }) {
  const [settings, updateSettings] = useSettings();
  const [boot, setBoot] = useState<Boot>({ kind: "loading" });
  const [run, setRunState] = useState<RunState | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [input, setInput] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [suggest, setSuggest] = useState<{ canonical: string; typed: string } | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [openTry, setOpenTry] = useState(0);
  const [finalFailed, setFinalFailed] = useState(false);
  // Slot scored during this mount: only it gets the animated reveal (a restored run shows the final state).
  const [scoredHere, setScoredHere] = useState<string | null>(null);

  const runRef = useRef<RunState | null>(null);
  const offsetRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const settingsRef = useRef(settings);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const openedFor = useRef<string | null>(null);
  const finalFor = useRef<string | null>(null);
  const finalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const finalTries = useRef(0);
  const submitRef = useRef<(o: { confirm?: boolean; final?: boolean }) => void>(() => {});
  const deviceId = useRef<string>("");
  const sound = useRef<ReturnType<typeof createSound> | null>(null);
  const lastTick = useRef<string | null>(null);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const play = useCallback((cue: Cue, i?: number) => {
    if (!settingsRef.current.sound) return;
    sound.current?.play(cue, i);
  }, []);
  const unlockSound = useCallback(() => {
    sound.current ??= createSound();
    sound.current.unlock();
  }, []);

  // Audio unlocks on the first gesture in the round (Play, typing, submit).
  useEffect(() => {
    const go = () => {
      unlockSound();
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
    window.addEventListener("pointerdown", go);
    window.addEventListener("keydown", go);
    return () => {
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
  }, [unlockSound]);

  useEffect(
    () => () => {
      sound.current?.close();
      sound.current = null;
    },
    [],
  );

  const setRun = useCallback((next: RunState | null) => {
    runRef.current = next;
    if (next) saveRun(next);
    setRunState(next);
  }, []);
  const update = useCallback(
    (fn: (r: RunState) => RunState) => {
      if (runRef.current) setRun(fn(runRef.current));
    },
    [setRun],
  );

  // Boot: server day and clock offset, then the run to continue.
  const start = useCallback(async () => {
    setBoot({ kind: "loading" });
    deviceId.current = getDeviceId();
    const info = await fetchDay();
    if (!info) return setBoot({ kind: "error" });
    offsetRef.current = info.offset;
    const day = practice ? 0 : info.day;
    if (day <= 0 && !practice) return setBoot({ kind: "soon" });
    setNow(Date.now() + info.offset);
    openedFor.current = null; // a restart (after an error) opens the current slot again
    setOpenTry((n) => n + 1);
    setRun(chooseRun(day, info.resetAt, Date.now() + info.offset));
    setBoot({ kind: "ready", day, offset: info.offset, url: info.url });
  }, [practice, setRun]);

  useEffect(() => {
    // A deferred call keeps the effect body free of synchronous state updates.
    const t = setTimeout(() => void start(), 0);
    return () => clearTimeout(t);
  }, [start]);

  const slotKey = run ? `${run.runId}:${run.slot}` : null;
  const active = run !== null && (run.phase === "preview" || run.phase === "answer");

  // Open the current slot (idempotent on the server: the same deadline on every reopen).
  useEffect(() => {
    const r = runRef.current;
    if (!r || !active || !slotKey || openedFor.current === slotKey) return;
    openedFor.current = slotKey;
    let cancelled = false;
    (async () => {
      const res = await postJson<{ text: string; deadline: number; openToken: string; error?: string }>("/api/open", {
        day: r.day,
        runId: r.runId,
        deviceId: deviceId.current,
        q: r.slot,
      });
      if (cancelled) return;
      if (res.status === 200 && res.body) {
        const { text: qText, deadline, openToken } = res.body;
        setText(qText);
        update((cur) => (cur.runId === r.runId && cur.slot === r.slot ? { ...cur, deadline, openToken } : cur));
      } else if (res.status === 409) {
        // This day is over (and so is its 30 minute window): drop the stale run and show the day over notice.
        clearRun(r.day);
        setNotice({ kind: "dayOver", text: brand.t.dayOver });
        setRun(null);
      } else if (res.status === 404 && res.body?.error === "not_scheduled") {
        // Nobody scheduled this day (the buffer ran out): say so and stop asking.
        setBoot({ kind: "noRound" });
      } else if (isPermanentError(res.status)) {
        // A client error will not fix itself: stop, and let the player start over.
        openedFor.current = null;
        setBoot({ kind: "error" });
      } else {
        openedFor.current = null;
        setNotice({ kind: "error", text: res.status === 0 ? brand.t.networkError : brand.t.errorGeneric });
        setTimeout(() => setOpenTry((n) => n + 1), 2000); // try again; the deadline is the same on every reopen
      }
    })();
    return () => {
      cancelled = true;
      if (openedFor.current === slotKey) openedFor.current = null;
    };
  }, [slotKey, active, openTry, update, setRun]);

  const submit = useCallback(
    (opts: { confirm?: boolean; final?: boolean }) => {
      const turn = async () => {
        const r = runRef.current;
        if (!r || !r.openToken || (r.phase !== "preview" && r.phase !== "answer")) return;
        const slot = r.slot;
        const typed = inputRef.current?.value ?? "";
        clearTimeout(finalTimer.current);
        const res = await postJson<GuessResponse>("/api/guess", {
          openToken: r.openToken,
          deviceId: deviceId.current,
          text: typed,
          allowCorrection: settingsRef.current.corrections,
          ...(opts.confirm ? { confirm: true } : {}),
          ...(opts.final ? { final: true } : {}),
        });
        const cur = runRef.current;
        if (!cur || cur.runId !== r.runId || cur.slot !== slot) return;
        const b = res.body;
        if (res.status === 200 && b && (b.status === "accepted" || b.status === "closed")) {
          const accepted = b.status === "accepted";
          setScoredHere(`${r.runId}:${slot}`);
          update((c): RunState => {
            const lastRejected = c.results.find((x) => x.slot === slot)?.lastRejected;
            const scored = {
              slot,
              canonical: accepted ? b.canonical : null,
              level: accepted ? b.level : null,
              points: accepted ? b.points : 0,
              ...(lastRejected !== undefined ? { lastRejected } : {}),
            };
            return {
              ...c,
              phase: "scored",
              results: [...c.results.filter((x) => x.slot !== slot), scored],
              receipts: Object.assign([...c.receipts], { [slot]: b.receipt }),
            };
          });
          setNotice(null);
          setSuggest(null);
          setFinalFailed(false);
          return;
        }
        if (res.status === 200 && b?.status === "suggest") {
          setSuggest({ canonical: b.canonical, typed });
          setNotice(null);
          return;
        }
        if (res.status === 200 && b?.status === "rejected") {
          setSuggest(null);
          const rejected = typed.trim();
          if (rejected) {
            update((c) => {
              const prev = c.results.find((x) => x.slot === slot) ?? { slot, canonical: null, level: null, points: 0 };
              return { ...c, results: [...c.results.filter((x) => x.slot !== slot), { ...prev, lastRejected: rejected }] };
            });
          }
          setNotice({ kind: "rejected", text: brand.t.rejected });
          if (settingsRef.current.clearOnReject) setInput("");
          return;
        }
        const text = res.status === 429 ? brand.t.rateLimited : res.status === 0 ? brand.t.networkError : brand.t.errorGeneric;
        setNotice({ kind: "error", text });
        if (opts.final) {
          // The timeout send must get through: keep retrying with backoff while the slot is active (the server
          // locks the first receipt and replays it, so repeats are safe) and offer a manual retry meanwhile.
          // A 4xx other than 429 will not change by itself (a dead day answers `closed`, not an error), so stop
          // the automatic retries there and leave only the manual button.
          finalTries.current += 1;
          if (finalTries.current >= 2 || isPermanentError(res.status)) setFinalFailed(true);
          if (isPermanentError(res.status)) return;
          const delay = Math.min(1000 * finalTries.current, 5000);
          finalTimer.current = setTimeout(() => submitRef.current({ final: true }), delay);
        }
      };
      chain.current = chain.current.then(turn, turn);
    },
    [update],
  );
  useEffect(() => {
    submitRef.current = submit;
  }, [submit]);
  useEffect(() => () => clearTimeout(finalTimer.current), []);

  // One clock tick drives the preview -> answer -> time-up transitions, all from the server deadline.
  useEffect(() => {
    if (boot.kind !== "ready") return;
    const id = setInterval(() => {
      const t = Date.now() + offsetRef.current;
      setNow(t);
      const r = runRef.current;
      if (!r || r.deadline === undefined || (r.phase !== "preview" && r.phase !== "answer")) return;
      const phase = t >= r.deadline - ANSWER_MS ? "answer" : "preview";
      if (phase !== r.phase) update((c) => ({ ...c, phase }));
      if (t >= r.deadline && finalFor.current !== `${r.runId}:${r.slot}`) {
        finalFor.current = `${r.runId}:${r.slot}`;
        submit({ final: true });
      }
    }, 100);
    return () => clearInterval(id);
  }, [boot.kind, update, submit]);

  const phaseNow: "preview" | "answer" | null =
    run && run.deadline !== undefined && active ? (now >= run.deadline - ANSWER_MS ? "answer" : "preview") : null;
  const editable = phaseNow === "answer" && now < (run?.deadline ?? 0);

  // One tick per whole second for the last five seconds of the answer phase.
  const tickSec =
    phaseNow === "answer" && run?.deadline !== undefined && now < run.deadline
      ? Math.ceil((run.deadline - now) / 1000)
      : null;
  useEffect(() => {
    if (tickSec === null || tickSec > 5 || tickSec < 1 || !slotKey) return;
    const id = `${slotKey}:${tickSec}`;
    if (lastTick.current === id) return;
    lastTick.current = id;
    play("tick");
  }, [tickSec, slotKey, play]);

  useEffect(() => {
    if (editable) inputRef.current?.focus();
  }, [editable, slotKey]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editable) return;
    unlockSound();
    play("submit");
    submit({ confirm: suggest !== null && suggest.typed === input ? true : undefined });
  }

  function next() {
    if (!run) return;
    setInput("");
    setNotice(null);
    setSuggest(null);
    setText(null);
    setFinalFailed(false);
    finalTries.current = 0;
    clearTimeout(finalTimer.current);
    update((c) => ({ ...c, slot: c.slot + 1, phase: "preview", deadline: undefined, openToken: undefined }));
  }

  async function finish() {
    const r = runRef.current;
    if (!r || finishing) return;
    setFinishing(true);
    setNotice(null);
    const res = await postJson<FinishResponse>("/api/finish", {
      day: r.day,
      runId: r.runId,
      deviceId: deviceId.current,
      receipts: r.receipts,
    });
    setFinishing(false);
    if (res.status === 200 && res.body) {
      const finishResponse = res.body;
      update((c) => ({ ...c, phase: "done", finish: finishResponse }));
    } else if (res.status === 409) {
      // The day and its 30 minute window are over: drop the dead run so today's round can start.
      clearRun(r.day);
      setNotice({ kind: "dayOver", text: brand.t.dayOver });
      setRun(null);
    } else {
      setNotice({ kind: "error", text: res.status === 0 ? brand.t.networkError : brand.t.errorGeneric });
    }
  }

  function playAgain() {
    openedFor.current = null;
    finalFor.current = null;
    setFinalFailed(false);
    finalTries.current = 0;
    clearTimeout(finalTimer.current);
    setInput("");
    setNotice(null);
    setSuggest(null);
    setText(null);
    const r = freshRun(0);
    setRun(r);
  }

  const homeLink = (
    <p>
      <Link href="/">{brand.t.homeLink}</Link>
    </p>
  );

  if (boot.kind === "loading") return <main className="page"><p>{brand.t.loading}</p></main>;
  if (boot.kind === "error")
    return (
      <main className="page">
        <p role="alert">{brand.t.networkError}</p>
        <button type="button" onClick={() => void start()}>{brand.t.retry}</button>
      </main>
    );
  if (boot.kind === "soon")
    return (
      <main className="page">
        <p>{brand.t.comingSoon}</p>
        <p><Link href="/practice">{brand.t.practice}</Link></p>
      </main>
    );
  if (boot.kind === "noRound")
    return (
      <main className="page">
        <p role="status">{practice ? brand.t.noPracticeRound : brand.t.noRoundToday}</p>
        {homeLink}
      </main>
    );
  if (!run)
    return (
      <main className="page">
        {notice ? <p role="alert">{notice.text}</p> : null}
        <p><button type="button" onClick={() => void start()}>{brand.t.play}</button></p>
        {homeLink}
      </main>
    );
  if (run.phase === "done")
    return (
      <main className="page">
        <Results run={run} onPlayAgain={practice ? playAgain : undefined} shareUrl={boot.kind === "ready" ? boot.url : undefined} />
        {homeLink}
      </main>
    );

  const slot = run.slot;
  const result = run.results.find((r) => r.slot === slot);
  const last = slot === QUESTIONS_PER_DAY - 1;
  const reduceMotion =
    settings.reduceMotion ||
    (typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false));
  const animateReveal = !reduceMotion && scoredHere === slotKey;
  const remaining = run.deadline === undefined ? 0 : run.deadline - now;

  return (
    <main className="page" data-testid="round" data-slot={slot} data-deadline={run.deadline ?? ""}>
      <div className="round-head">
        <h1 className="q-count">{brand.t.questionOf(slot + 1, QUESTIONS_PER_DAY)}</h1>
        <button
          type="button"
          className="mute-btn"
          aria-pressed={settings.sound}
          aria-label={settings.sound ? brand.t.soundOn : brand.t.soundOff}
          title={settings.sound ? brand.t.soundOn : brand.t.soundOff}
          onClick={() => {
            unlockSound();
            updateSettings({ sound: !settings.sound });
            if (editable) inputRef.current?.focus();
          }}
        >
          {settings.sound ? "🔊" : "🔇"}
        </button>
      </div>
      {run.phase === "scored" ? (
        <ScoredReveal
          key={slotKey}
          result={result}
          animate={animateReveal}
          announce={scoredHere === slotKey}
          onRung={(i) => play("rung", i)}
          onDone={() => {
            // Only a question scored in this mount gets a final cue, never a run restored after reload.
            if (scoredHere !== slotKey) return;
            const lv = result?.level ?? null;
            if (lv === "gem") play("gem");
            else if (!lv) play("miss");
            else if (!animateReveal) play("rung", LEVELS.indexOf(lv)); // reduce motion: just the final cue
          }}
        >
          <button type="button" autoFocus disabled={finishing} onClick={last ? () => void finish() : next}>
            {last ? brand.t.finish : brand.t.next}
          </button>
        </ScoredReveal>
      ) : (
        <>
          <p className="q-text" data-testid="question-text">{text ?? brand.t.loading}</p>
          {run.deadline !== undefined && phaseNow ? (
            <Countdown
              phase={phaseNow}
              remainingMs={phaseNow === "preview" ? run.deadline - ANSWER_MS - now : remaining}
              totalMs={phaseNow === "preview" ? PREVIEW_MS : ANSWER_MS}
            />
          ) : null}
          <form onSubmit={onSubmit}>
            <label htmlFor="answer">{brand.t.answerPlaceholder}</label>
            <input
              id="answer"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              readOnly={!editable}
              autoFocus
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="send"
              maxLength={80}
            />
            <button type="submit" disabled={!editable}>{brand.t.submit}</button>
          </form>
          {finalFailed ? (
            <button type="button" onClick={() => submit({ final: true })}>{brand.t.retry}</button>
          ) : null}
          <div role="status" aria-live="polite" className="notice">
            {suggest ? <p data-testid="suggest">{brand.t.didYouMean(suggest.canonical)}</p> : notice ? <p data-kind={notice.kind}>{notice.text}</p> : null}
          </div>
        </>
      )}
      {run.phase === "scored" && notice ? <p role="alert">{notice.text}</p> : null}
    </main>
  );
}
