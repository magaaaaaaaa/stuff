"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { editorT } from "@/brand/editor";
import { LEVELS, type Level } from "@/lib/scoring";
import { editorFetch, failureText } from "./api";

type Row = { typed: string; count: number; day: number; slot: number; reportId: number };
type Group = { questionId: number; text: string; status: string; answers: { id: number; canonical: string }[]; rows: Row[] };
type Data = { groups: Group[]; suggestions: { id: number; text: string }[] };

const t = editorT.inbox;

function ReportRow({ group, row, onDone }: { group: Group; row: Row; onDone: () => void }) {
  const [level, setLevel] = useState<Level>("deep");
  const [answerId, setAnswerId] = useState<number>(group.answers[0]?.id ?? 0);
  const [err, setErr] = useState<string | null>(null);

  async function act(body: Record<string, unknown>) {
    const r = await editorFetch(`/api/editor/inbox/${row.reportId}`, "POST", body);
    if (r.status === 200) onDone();
    else setErr(r.status === 409 ? t.alreadyHandled : r.status === 400 ? t.failed : failureText(r.status, r.body));
  }

  return (
    <div className="editor-row">
      <strong>{row.typed}</strong>
      {row.count > 1 && <span className="editor-badge">{t.times(row.count)}</span>}
      <span className="editor-muted">{t.where(row.day, row.slot)}</span>
      <select aria-label={t.level} value={level} onChange={(e) => setLevel(e.target.value as Level)}>
        {LEVELS.filter((l) => l !== "gem").map((l) => (
          <option key={l} value={l}>{l}</option>
        ))}
      </select>
      <button onClick={() => void act({ action: "add_answer", level })}>{t.addAnswer}</button>
      <select aria-label={t.aliasTarget} value={answerId} onChange={(e) => setAnswerId(Number(e.target.value))}>
        {group.answers.map((a) => (
          <option key={a.id} value={a.id}>{a.canonical}</option>
        ))}
      </select>
      <button disabled={!answerId} onClick={() => void act({ action: "add_alias", answerId })}>{t.addAlias}</button>
      <button onClick={() => void act({ action: "dismiss" })}>{t.dismiss}</button>
      {err && <span role="alert" className="editor-error">{err}</span>}
    </div>
  );
}

export function Inbox() {
  const [data, setData] = useState<Data | null | undefined>(undefined);
  const [note, setNote] = useState(false);
  const [tick, setTick] = useState(0);
  const load = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    let live = true;
    void editorFetch<Data>("/api/editor/inbox").then((r) => {
      if (live) setData(r.status === 200 && r.body ? r.body : null);
    });
    return () => {
      live = false;
    };
  }, [tick]);

  async function dismissSuggestion(id: number) {
    await editorFetch(`/api/editor/inbox/${id}`, "POST", { target: "suggestion", action: "dismiss" });
    load();
  }

  return (
    <main className="editor">
      <h1>{t.heading}</h1>
      <p>
        <Link href="/editor">{editorT.list.heading}</Link> · <Link href="/editor/calendar">{editorT.calendar.nav}</Link>
      </p>
      {data === undefined && <p>{t.loading}</p>}
      {data === null && <p role="alert" className="editor-error">{t.loadFailed}</p>}
      {note && <p role="status">{t.needsReview}</p>}
      {data && (
        <>
          <h2>{t.reports}</h2>
          {data.groups.length === 0 && <p>{t.empty}</p>}
          {data.groups.map((g) => (
            <section key={g.questionId} className="editor-group">
              <h3>
                {g.text} <Link href={`/editor/questions/${g.questionId}`}>{t.open}</Link>
              </h3>
              {g.rows.map((r) => (
                <ReportRow key={r.reportId} group={g} row={r} onDone={() => { setNote(true); load(); }} />
              ))}
            </section>
          ))}
          <h2>{t.suggestions}</h2>
          {data.suggestions.length === 0 && <p>{t.empty}</p>}
          <ul className="editor-list">
            {data.suggestions.map((s) => (
              <li key={s.id}>
                <span>{s.text}</span>
                <button onClick={() => void dismissSuggestion(s.id)}>{t.dismiss}</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
