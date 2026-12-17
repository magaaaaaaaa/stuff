"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { brand } from "@/brand/brand";
import { editorT } from "@/brand/editor";
import { LEVELS, QUESTION_TYPES, type Level, type QuestionType } from "@/lib/scoring";
import { editorFetch, failureText } from "./api";

type Row = {
  key: number; // client-only identity
  id?: number;
  canonical: string;
  aliases: string[];
  level: Level;
  gemNote: string;
  surnameAlone: boolean;
};
type Loaded = {
  id: number;
  text: string;
  type: QuestionType;
  limitText: string | null;
  sourceNotes: string | null;
  status: "draft" | "review" | "approved";
  version: { id: number; version: number; approved: boolean } | null;
  answers: { id: number; canonical: string; aliases: string[]; level: Level; gemNote: string | null; surnameAlone: boolean }[];
};
type Hit = { probe: string; canonical: string; points: number };
type TestOut = { result: { kind: "exact" | "correction" | "reject"; answer?: { canonical: string } }; points: number };

/** Identity of an exact hit: acknowledgements are matched by (probe, canonical). */
const ackKey = (h: Hit): string => `${h.probe}\u0000${h.canonical}`;

let nextKey = 1;
const t = editorT.question;

export function QuestionEditor({ id }: { id: number }) {
  const [loaded, setLoaded] = useState<Loaded | null | undefined>(undefined);
  const [text, setText] = useState("");
  const [type, setType] = useState<QuestionType>("category");
  const [limitText, setLimitText] = useState("");
  const [sourceNotes, setSourceNotes] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [pending, setPending] = useState<Hit[]>([]);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [guess, setGuess] = useState("");
  const [testOut, setTestOut] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const apply = useCallback((q: Loaded) => {
    setLoaded(q);
    setText(q.text);
    setType(q.type);
    setLimitText(q.limitText ?? "");
    setSourceNotes(q.sourceNotes ?? "");
    setRows(q.answers.map((a) => ({ key: nextKey++, id: a.id, canonical: a.canonical, aliases: a.aliases, level: a.level, gemNote: a.gemNote ?? "", surnameAlone: a.surnameAlone })));
  }, []);

  useEffect(() => {
    let live = true;
    void editorFetch<Loaded>(`/api/editor/questions/${id}`).then((r) => {
      if (!live) return;
      if (r.status === 200 && r.body) apply(r.body);
      else setLoaded(null);
    });
    return () => {
      live = false;
    };
  }, [id, apply]);

  const payload = () => ({
    text,
    type,
    limitText: limitText || null,
    sourceNotes: sourceNotes || null,
    answers: rows.map((r) => ({
      ...(r.id === undefined ? {} : { id: r.id }),
      canonical: r.canonical,
      aliases: r.aliases.filter((a) => a.trim()),
      level: r.level,
      gemNote: r.level === "gem" ? r.gemNote : null,
      surnameAlone: r.surnameAlone,
    })),
  });

  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  /** One gem only: choosing a new gem sends the previous one back to deep. */
  const setLevel = (key: number, level: Level) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, level } : level === "gem" && r.level === "gem" ? { ...r, level: "deep" } : r)));

  async function save(): Promise<boolean> {
    setMessage(null);
    const r = await editorFetch<Loaded>(`/api/editor/questions/${id}`, "PUT", payload());
    if (r.status === 200 && r.body) {
      apply(r.body);
      setMessage(t.saved);
      return true;
    }
    setMessage(`${t.saveFailed}: ${failureText(r.status, r.body)}`);
    return false;
  }

  async function approve() {
    setBusy(true);
    setErrors([]);
    setWarnings([]);
    setPending([]);
    if (await save()) {
      const acknowledged = pending.filter((h) => ticked.has(ackKey(h))).map((h) => ({ probe: h.probe, canonical: h.canonical }));
      const r = await editorFetch<{ ok: boolean; versionId?: number; errors?: string[]; warnings?: string[]; pendingExacts?: Hit[]; message?: string }>(
        `/api/editor/questions/${id}/approve`,
        "POST",
        { acknowledged },
      );
      if (r.status === 200 && r.body?.ok) {
        setMessage(t.approved);
        setWarnings(r.body.warnings ?? []);
        const fresh = await editorFetch<Loaded>(`/api/editor/questions/${id}`);
        if (fresh.status === 200 && fresh.body) apply(fresh.body);
      } else if (r.status === 422 && r.body) {
        setErrors(r.body.errors ?? []);
        setWarnings(r.body.warnings ?? []);
        setPending(r.body.pendingExacts ?? []);
        setTicked(new Set());
      } else {
        setErrors([failureText(r.status, r.body)]);
      }
    }
    setBusy(false);
  }

  async function runTest() {
    setTestOut(null);
    const r = await editorFetch<TestOut>(`/api/editor/questions/${id}/test`, "POST", { guess, answers: payload().answers });
    if (r.status !== 200 || !r.body) return setTestOut(failureText(r.status, r.body));
    const { result, points } = r.body;
    setTestOut(
      result.kind === "exact"
        ? editorT.test.exact(result.answer!.canonical, points)
        : result.kind === "correction"
          ? editorT.test.correction(result.answer!.canonical, points)
          : editorT.test.reject,
    );
  }

  if (loaded === undefined) return <main className="editor"><p>{editorT.list.loading}</p></main>;
  if (loaded === null) return <main className="editor"><p role="alert" className="editor-error">{editorT.errors.notFound}</p><Link href="/editor">{t.back}</Link></main>;

  return (
    <main className="editor">
      <p><Link href="/editor">{t.back}</Link></p>
      <h1>{t.status}: {editorT.list.status[loaded.status]}{loaded.version ? ` (v${loaded.version.version})` : ""}</h1>
      {loaded.version?.approved && <p>{t.editedCopy}</p>}

      <label>{t.text}<textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <label>{t.type}
        <select value={type} onChange={(e) => setType(e.target.value as QuestionType)}>
          {QUESTION_TYPES.map((x) => <option key={x} value={x}>{t.typeNames[x]}</option>)}
        </select>
      </label>
      <label>{t.limit}<input value={limitText} onChange={(e) => setLimitText(e.target.value)} /></label>
      <label>{t.sourceNotes}<textarea rows={2} value={sourceNotes} onChange={(e) => setSourceNotes(e.target.value)} /></label>

      <h2>{t.answers}</h2>
      {[...LEVELS].reverse().map((level) => {
        const group = rows.filter((r) => r.level === level);
        return (
          <section key={level} className="editor-group" data-level={level} aria-label={brand.levelNames[level]}>
            <h3>{brand.levelNames[level]} ({group.length})</h3>
            {group.length === 0 && <p className="editor-muted">{t.empty}</p>}
            {group.map((r) => (
              <div key={r.key} className="editor-row" data-testid="answer-row">
                <input aria-label={t.canonical} value={r.canonical} onChange={(e) => patch(r.key, { canonical: e.target.value })} />
                <span role="group" className="editor-levels">
                  {LEVELS.map((l) => (
                    <button key={l} type="button" aria-pressed={r.level === l} title={brand.levelNames[l]} onClick={() => setLevel(r.key, l)}>
                      {brand.levelNames[l]}
                    </button>
                  ))}
                </span>
                <label><input type="checkbox" checked={r.surnameAlone} onChange={(e) => patch(r.key, { surnameAlone: e.target.checked })} /> {t.surnameAlone}</label>
                <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>{t.removeAnswer}</button>
                {r.level === "gem" && (
                  <input aria-label={t.gemNote} placeholder={t.gemNote} value={r.gemNote} onChange={(e) => patch(r.key, { gemNote: e.target.value })} />
                )}
                <div className="editor-aliases">
                  {r.aliases.map((a, i) => (
                    <span key={i}>
                      <input aria-label={t.aliases} value={a} onChange={(e) => patch(r.key, { aliases: r.aliases.map((x, j) => (j === i ? e.target.value : x)) })} />
                      <button type="button" aria-label={t.removeAlias} onClick={() => patch(r.key, { aliases: r.aliases.filter((_, j) => j !== i) })}>×</button>
                    </span>
                  ))}
                  <button type="button" onClick={() => patch(r.key, { aliases: [...r.aliases, ""] })}>{t.addAlias}</button>
                </div>
              </div>
            ))}
          </section>
        );
      })}
      <button type="button" onClick={() => setRows((rs) => [...rs, { key: nextKey++, canonical: "", aliases: [], level: "deep", gemNote: "", surnameAlone: false }])}>
        {t.addAnswer}
      </button>

      <section className="editor-test">
        <h2>{editorT.test.heading}</h2>
        <input aria-label={editorT.test.placeholder} placeholder={editorT.test.placeholder} value={guess} onChange={(e) => setGuess(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void runTest(); }} />
        <button type="button" onClick={() => void runTest()}>{editorT.test.submit}</button>
        {testOut && <p data-testid="test-result">{testOut}</p>}
      </section>

      <div className="editor-actions">
        <button type="button" onClick={() => { setBusy(true); void save().finally(() => setBusy(false)); }} disabled={busy}>{t.save}</button>
        <button type="button" onClick={() => void approve()} disabled={busy} title={t.approveHint}>{t.approve}</button>
      </div>
      {message && <p role="status" data-testid="editor-message">{message}</p>}
      {errors.length > 0 && (
        <ul role="alert" className="editor-error" data-testid="approve-errors">
          {errors.map((e, i) => <li key={i}>{e}</li>)}
        </ul>
      )}
      {warnings.length > 0 && (
        <ul className="editor-muted" data-testid="approve-warnings" aria-label={t.warnings}>
          {warnings.map((w, i) => <li key={i}>{w}</li>)}
        </ul>
      )}
      {pending.map((h) => {
        const k = ackKey(h);
        return (
          <label key={k} className="editor-ack">
            <input type="checkbox" checked={ticked.has(k)} onChange={(e) => setTicked((s) => { const n = new Set(s); if (e.target.checked) n.add(k); else n.delete(k); return n; })} />
            {t.ackExact(h.probe, h.canonical)}
          </label>
        );
      })}
    </main>
  );
}
