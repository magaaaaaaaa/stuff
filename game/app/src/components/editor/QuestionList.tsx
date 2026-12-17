"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { editorT } from "@/brand/editor";
import { editorFetch } from "./api";

type Item = { id: number; text: string; type: string; status: "draft" | "review" | "approved"; answerCount: number };
const FILTERS = ["", "draft", "review", "approved"] as const;

export function QuestionList() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("");
  const [items, setItems] = useState<Item[] | null | undefined>(undefined); // undefined = loading, null = failed

  useEffect(() => {
    let live = true;
    void editorFetch<{ questions: Item[] }>(`/api/editor/questions${filter ? `?status=${filter}` : ""}`).then((r) => {
      if (live) setItems(r.status === 200 && r.body ? r.body.questions : null);
    });
    return () => {
      live = false;
    };
  }, [filter]);

  return (
    <main className="editor">
      <h1>{editorT.list.heading}</h1>
      <p>
        <Link href="/editor/import">{editorT.list.import}</Link> · <Link href="/editor/calendar">{editorT.calendar.nav}</Link> ·{" "}
        <Link href="/editor/inbox">{editorT.inbox.nav}</Link>
      </p>
      <div role="group" className="editor-filters">
        {FILTERS.map((f) => (
          <button key={f || "all"} aria-pressed={filter === f} onClick={() => { setItems(undefined); setFilter(f); }}>
            {f ? editorT.list.status[f] : editorT.list.filterAll}
          </button>
        ))}
      </div>
      {items === undefined && <p>{editorT.list.loading}</p>}
      {items === null && <p role="alert" className="editor-error">{editorT.list.loadFailed}</p>}
      {items && items.length === 0 && <p>{editorT.list.empty}</p>}
      {items && items.length > 0 && (
        <ul className="editor-list">
          {items.map((q) => (
            <li key={q.id}>
              <Link href={`/editor/questions/${q.id}`}>{q.text}</Link>
              <span className="editor-badge" data-status={q.status}>{editorT.list.status[q.status]}</span>
              <span>{q.answerCount}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
