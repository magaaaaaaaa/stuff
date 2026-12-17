"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { editorT } from "@/brand/editor";
import type { QuestionType } from "@/lib/scoring";
import { checkMix } from "@/server/editor/mix";
import { editorFetch, failureText } from "./api";

type Slot = { slot: number; versionId: number; text: string; type: QuestionType };
type Day = { day: number; date: string | null; slots: Slot[]; full: boolean; warnings: string[] };
type Pick = { versionId: number; questionId: number; text: string; type: QuestionType };
type Data = { today: number; days: Day[]; bufferDays: number; lowBuffer: boolean; approved: Pick[] };

const t = editorT.calendar;
const SLOTS = [0, 1, 2, 3, 4, 5, 6];

function DayRow({ day, approved, onSaved }: { day: Day; approved: Pick[]; onSaved: () => void }) {
  const initial = SLOTS.map((i) => day.slots.find((s) => s.slot === i)?.versionId ?? 0);
  const [chosen, setChosen] = useState<number[]>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const known = new Map<number, { text: string; type: QuestionType }>();
  for (const p of approved) known.set(p.versionId, p);
  for (const s of day.slots) if (!known.has(s.versionId)) known.set(s.versionId, s);
  const complete = chosen.every((v) => v > 0);
  const dirty = chosen.some((v, i) => v !== initial[i]);
  const warnings = complete ? checkMix(chosen.map((v) => known.get(v)!.type)) : [];

  async function save() {
    const r = await editorFetch(`/api/editor/days/${day.day}`, "PUT", { versionIds: chosen });
    if (r.status === 200) {
      setMsg({ ok: true, text: t.saved });
      onSaved();
    } else setMsg({ ok: false, text: r.status === 409 ? t.pastDay : r.status === 400 ? t.notNewest : failureText(r.status, r.body) });
  }

  return (
    <section className="editor-group" data-day={day.day}>
      <h2>{day.day === 0 ? t.practice : t.day(day.day, day.date ?? "")}</h2>
      <ol className="editor-slots">
        {SLOTS.map((i) => (
          <li key={i}>
            <label>
              {t.slot(i + 1)}
              <select
                value={chosen[i]}
                onChange={(e) => {
                  setMsg(null);
                  setChosen(chosen.map((v, j) => (j === i ? Number(e.target.value) : v)));
                }}
              >
                <option value={0}>{t.choose}</option>
                {[...known].map(([id, q]) => (
                  <option key={id} value={id}>
                    {q.text} · {editorT.question.typeNames[q.type]}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ol>
      {warnings.length > 0 && (
        <ul className="editor-warnings">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      <div className="editor-actions">
        <button disabled={!complete || !dirty} onClick={() => void save()}>
          {t.save}
        </button>
        {msg && (
          <span role={msg.ok ? "status" : "alert"} className={msg.ok ? undefined : "editor-error"}>
            {msg.text}
          </span>
        )}
      </div>
    </section>
  );
}

export function Calendar() {
  const [data, setData] = useState<Data | null | undefined>(undefined); // undefined = loading, null = failed
  const [tick, setTick] = useState(0);
  const load = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    let live = true;
    void editorFetch<Data>("/api/editor/days").then((r) => {
      if (live) setData(r.status === 200 && r.body ? r.body : null);
    });
    return () => {
      live = false;
    };
  }, [tick]);

  return (
    <main className="editor">
      <h1>{t.heading}</h1>
      <p>
        <Link href="/editor">{editorT.list.heading}</Link> · <Link href="/editor/inbox">{editorT.inbox.nav}</Link>
      </p>
      {data === undefined && <p>{t.loading}</p>}
      {data === null && <p role="alert" className="editor-error">{t.loadFailed}</p>}
      {data && (
        <>
          <p role={data.lowBuffer ? "alert" : "status"} className={data.lowBuffer ? "editor-banner-red" : undefined}>
            {data.lowBuffer ? t.bufferLow(data.bufferDays) : t.bufferOk(data.bufferDays)}
          </p>
          {data.days.map((d) => (
            // Remounting on a changed slot list resets the row's draft to what the server now holds.
            <DayRow key={`${d.day}:${d.slots.map((s) => s.versionId).join(",")}`} day={d} approved={data.approved} onSaved={load} />
          ))}
        </>
      )}
    </main>
  );
}
