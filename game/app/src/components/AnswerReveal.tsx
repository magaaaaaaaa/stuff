"use client";

import { useCallback, useRef, useState } from "react";
import { brand } from "@/brand/brand";
import { getJson } from "@/client/api";
import { getDeviceId } from "@/client/device";
import type { QResult } from "@/client/runState";
import { ReportButton } from "@/components/ReportButton";
import { LEVELS, type Level } from "@/lib/scoring";

type Item = { canonical: string; level: Level; note: string | null; count: number };
type Page = { answers: Item[]; total: number };

const PAGE = 100;

/** One question: the player's answer, how many gave it, and the full accepted list (gem first), 100 at a time. */
export function AnswerReveal({ day, slot, result, count }: { day: number; slot: number; result: QResult | undefined; count: number | null }) {
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<Level | "">("");
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const requestId = useRef(0);

  const load = useCallback(
    async (lvl: Level | "", from: number) => {
      const id = ++requestId.current;
      setBusy(true);
      setError(false);
      const q = new URLSearchParams({ day: String(day), deviceId: getDeviceId(), slot: String(slot), page: String(from / PAGE) });
      if (lvl) q.set("level", lvl);
      const res = await getJson<Page>(`/api/reveal?${q}`);
      if (id !== requestId.current) return; // a newer request (another level) superseded this one
      setBusy(false);
      if (res.status !== 200 || !res.body) return setError(true);
      const page = res.body;
      setTotal(page.total);
      setItems((prev) => (from === 0 ? page.answers : [...prev, ...page.answers]));
    },
    [day, slot],
  );

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && items.length === 0) void load(level, 0);
  }
  function changeLevel(v: string) {
    const lvl = (LEVELS as readonly string[]).includes(v) ? (v as Level) : "";
    setLevel(lvl);
    setItems([]);
    void load(lvl, 0);
  }

  const id = `reveal-${slot}`;
  return (
    <li className="reveal" data-testid="reveal">
      <p className="reveal-head">
        <span className="q-no">{slot + 1}.</span>{" "}
        {result?.canonical ? (
          <>
            <strong>{result.canonical}</strong>{" "}
            {result.level ? <span className={`chip lvl-${result.level}`}>{brand.levelEmoji[result.level]} {brand.levelNames[result.level]}</span> : null}{" "}
            <span>{brand.t.points(result.points)}</span>
          </>
        ) : (
          <span>{brand.t.noAnswer}</span>
        )}
      </p>
      {result?.canonical && count !== null ? <p className="muted">{brand.t.playersGaveAnswer(count)}</p> : null}
      {result?.lastRejected !== undefined ? <ReportButton day={day} slot={slot} typed={result.lastRejected} /> : null}
      <button type="button" className="secondary" aria-expanded={open} aria-controls={id} onClick={toggle}>
        {open ? brand.t.hideAnswers : brand.t.showAllAnswers}
      </button>
      {open ? (
        <div id={id}>
          <label>
            {brand.t.filterByLevel}{" "}
            <select value={level} disabled={busy} onChange={(e) => changeLevel(e.target.value)}>
              <option value="">{brand.t.levelFilterAll}</option>
              {LEVELS.map((l) => (
                <option key={l} value={l}>{brand.levelNames[l]}</option>
              ))}
            </select>
          </label>
          <ul className="accepted" data-testid="accepted-list">
            {items.map((a) => (
              <li key={`${a.level}:${a.canonical}`} data-level={a.level}>
                <span className={`chip lvl-${a.level}`}>{brand.levelEmoji[a.level]}</span> {a.canonical}{" "}
                <span className="muted">{brand.t.playersGaveAnswer(a.count)}</span>
                {a.note ? <span className="note"> {brand.t.gemNoteLabel}: {a.note}</span> : null}
              </li>
            ))}
          </ul>
          {error ? <p role="alert">{brand.t.errorGeneric}</p> : null}
          {items.length < total ? (
            <button type="button" className="secondary" disabled={busy} onClick={() => void load(level, items.length)}>
              {brand.t.showMore}
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
