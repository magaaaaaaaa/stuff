import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { answers, questions, questionVersions, reports, suggestions } from "@/db/schema";
import { LEVELS } from "@/lib/scoring";
import { normalize } from "@/lib/match/normalize";
import { getQuestion, questionInput, saveQuestion, type AnswerInput } from "./questions";

const LIMIT = 200;

export const inboxAction = z.object({
  target: z.enum(["report", "suggestion"]).default("report"),
  action: z.enum(["add_answer", "add_alias", "dismiss"]),
  answerId: z.number().int().positive().optional(),
  level: z.enum(LEVELS).optional(),
});
export type InboxAction = z.infer<typeof inboxAction>;

/**
 * The newest 200 unhandled reports grouped by question; identical typed texts of one question are one row
 * with a count. Plus the newest 200 unhandled suggestions.
 */
export async function listInbox() {
  const db = getDb();
  const rows = await db
    .select({
      id: reports.id,
      day: reports.day,
      slot: reports.slot,
      typed: reports.typed,
      questionId: questionVersions.questionId,
    })
    .from(reports)
    .innerJoin(questionVersions, eq(questionVersions.id, reports.versionId))
    .where(eq(reports.status, "new"))
    .orderBy(desc(reports.id))
    .limit(LIMIT);

  const qids = [...new Set(rows.map((r) => r.questionId))];
  const qrows = qids.length
    ? await db
        .select({ id: questions.id, text: questions.text, status: questions.status, currentVersionId: questions.currentVersionId })
        .from(questions)
        .where(inArray(questions.id, qids))
    : [];
  const vids = qrows.map((q) => q.currentVersionId).filter((v): v is number => v !== null);
  const arows = vids.length
    ? await db.select({ id: answers.id, versionId: answers.versionId, canonical: answers.canonical }).from(answers).where(inArray(answers.versionId, vids)).orderBy(answers.id)
    : [];

  type Row = { typed: string; count: number; day: number; slot: number; reportId: number };
  const groups = new Map<number, Row[]>();
  for (const r of rows) { // newest first, so the first row of a typed text carries its latest id/day/slot
    const list = groups.get(r.questionId) ?? [];
    const same = list.find((x) => x.typed === r.typed);
    if (same) same.count++;
    else list.push({ typed: r.typed, count: 1, day: r.day, slot: r.slot, reportId: r.id });
    groups.set(r.questionId, list);
  }
  const out = qrows
    .map((q) => ({
      questionId: q.id,
      text: q.text,
      status: q.status,
      answers: arows.filter((a) => a.versionId === q.currentVersionId).map(({ id, canonical }) => ({ id, canonical })),
      rows: groups.get(q.id) ?? [],
    }))
    .sort((a, b) => b.rows[0].reportId - a.rows[0].reportId);

  const sug = await db
    .select({ id: suggestions.id, text: suggestions.text, createdAt: suggestions.createdAt })
    .from(suggestions)
    .where(eq(suggestions.status, "new"))
    .orderBy(desc(suggestions.id))
    .limit(LIMIT);
  return { groups: out, suggestions: sug };
}

export type InboxResult = { ok: true } | { ok: false; status: 400 | 404 | 409 };

class Abort extends Error {
  constructor(readonly status: 400 | 404 | 409) {
    super("inbox abort");
  }
}

const typedText = z.string().trim().min(1).max(200);

/**
 * Handles one inbox item. add_answer / add_alias edit the question through the editor's save path
 * (copy-on-write: an approved version is never touched), then the question goes back to `review`.
 * A report's action covers all identical reports of the same question. Everything happens in one
 * transaction that first claims the reports (a concurrent second request gets 409) and rolls back on any failure.
 */
export async function handleInbox(id: number, a: InboxAction): Promise<InboxResult> {
  const db = getDb();
  if (a.target === "suggestion") {
    if (a.action !== "dismiss") return { ok: false, status: 400 };
    const done = await db.update(suggestions).set({ status: "dismissed" }).where(and(eq(suggestions.id, id), eq(suggestions.status, "new"))).returning({ id: suggestions.id });
    if (done.length) return { ok: true };
    const [exists] = await db.select({ id: suggestions.id }).from(suggestions).where(eq(suggestions.id, id));
    return { ok: false, status: exists ? 409 : 404 };
  }
  if (a.action === "add_answer" && a.level === "gem") return { ok: false, status: 400 }; // a gem needs a note and is unique

  try {
    await db.transaction(async (tx) => {
      const [report] = await tx
        .select({ typed: reports.typed, status: reports.status, questionId: questionVersions.questionId })
        .from(reports)
        .innerJoin(questionVersions, eq(questionVersions.id, reports.versionId))
        .where(eq(reports.id, id))
        .for("update", { of: reports });
      if (!report) throw new Abort(404);
      if (report.status !== "new") throw new Abort(409);
      const typed = typedText.safeParse(report.typed);
      const versionIds = (await tx.select({ id: questionVersions.id }).from(questionVersions).where(eq(questionVersions.questionId, report.questionId))).map((v) => v.id);
      const mark = (status: "handled" | "dismissed") =>
        tx.update(reports).set({ status }).where(and(inArray(reports.versionId, versionIds), eq(reports.typed, report.typed), eq(reports.status, "new")));

      if (a.action === "dismiss") {
        await mark("dismissed");
        return;
      }
      if (!typed.success) throw new Abort(400);
      const q = await getQuestion(report.questionId, tx);
      if (!q) throw new Abort(404);
      const list: AnswerInput[] = q.answers.map((x) => ({ id: x.id, canonical: x.canonical, aliases: x.aliases, level: x.level, gemNote: x.gemNote, surnameAlone: x.surnameAlone }));
      const norm = normalize(typed.data);
      if (a.action === "add_answer") {
        const known = list.some((x) => [x.canonical, ...x.aliases].some((t) => normalize(t) === norm));
        if (!known) list.push({ canonical: typed.data, aliases: [], level: a.level ?? "deep", gemNote: null, surnameAlone: false });
      } else {
        const target = list.find((x) => x.id === a.answerId);
        if (!target) throw new Abort(400);
        if (![target.canonical, ...target.aliases].some((t) => normalize(t) === norm)) target.aliases = [...target.aliases, typed.data];
      }
      const input = questionInput.safeParse({ text: q.text, type: q.type, limitText: q.limitText, sourceNotes: q.sourceNotes, answers: list });
      if (!input.success) throw new Abort(400);
      if (!(await saveQuestion(report.questionId, input.data, tx))) throw new Abort(404);
      await tx.update(questions).set({ status: "review" }).where(eq(questions.id, report.questionId));
      await mark("handled");
    });
    return { ok: true };
  } catch (e) {
    if (e instanceof Abort) return { ok: false, status: e.status };
    throw e;
  }
}
