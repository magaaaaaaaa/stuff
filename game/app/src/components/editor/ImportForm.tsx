"use client";

import Link from "next/link";
import { useState } from "react";
import { editorT } from "@/brand/editor";
import { editorFetch, failureText } from "./api";

export function ImportForm() {
  const [text, setText] = useState("");
  const [created, setCreated] = useState<number | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setErrors([]);
    setCreated(null);
    let draft: unknown;
    try {
      draft = JSON.parse(text);
    } catch {
      setErrors([editorT.importPage.badJson]);
      return;
    }
    setBusy(true);
    const r = await editorFetch<{ created: number; errors: string[] }>("/api/editor/import", "POST", { draft });
    setBusy(false);
    if (r.status !== 200 || !r.body) {
      setErrors([failureText(r.status, r.body)]);
      return;
    }
    setCreated(r.body.created);
    setErrors(r.body.errors);
  }

  return (
    <main className="editor">
      <h1>{editorT.importPage.heading}</h1>
      <p>{editorT.importPage.hint}</p>
      <label>
        {editorT.importPage.file}
        <input type="file" accept="application/json,.json" onChange={(e) => void e.target.files?.[0]?.text().then(setText)} />
      </label>
      <label>
        {editorT.importPage.text}
        <textarea rows={14} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <button onClick={() => void submit()} disabled={busy || !text.trim()}>{editorT.importPage.submit}</button>
      {created !== null && <p data-testid="import-created">{editorT.importPage.created(created)}</p>}
      {errors.length > 0 && (
        <ul role="alert" className="editor-error" data-testid="import-errors">
          {errors.map((e, i) => <li key={i}>{e}</li>)}
        </ul>
      )}
      <p><Link href="/editor">{editorT.importPage.back}</Link></p>
    </main>
  );
}
