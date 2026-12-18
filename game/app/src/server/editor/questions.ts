import { asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Db } from "@/db/client";
import { answers, questions, questionVersions } from "@/db/schema";
import { buildIndex, match, type MatchResult } from "@/lib/match/matcher";
import { LEVEL_POINTS, LEVELS, QUESTION_TYPES } from "@/lib/scoring";
import { buildKeys } from "@/server/sidecar";
import { workingVersion, type Tx } from "./versions";

export const answerInput = z.object({
  id: z.number().int().optional(),
  canonical: z.string().trim().min(1).max(200),
  aliases: z.array(z.string().trim().min(1).max(200)).max(50).default([]),
  level: z.enum(LEVELS),
  gemNote: z.string().max(1000).nullish(),
  surnameAlone: z.boolean().default(false),
});
export type AnswerInput = z.infer<typeof answerInput>;

export const questionInput = z.object({
  text: z.string().trim().min(1).max(500),
  type: z.enum(QUESTION_TYPES),
  limitText: z.string().max(200).nullish(),
  sourceNotes: z.string().max(4000).nullish(),
  answers: z.array(answerInput).max(2000),
});
export type QuestionInput = z.infer<typeof questionInput>;

export type QuestionStatus = "draft" | "review" | "approved";

export async function listQuestions(status?: QuestionStatus) {
  const db = getDb();
  const rows = await db
    .select({ id: questions.id, text: questions.text, type: questions.type, status: questions.status, createdAt: questions.createdAt })
    .from(questions)
    .where(status ? eq(questions.status, status) : undefined)
    .orderBy(desc(questions.id))
    .limit(1000);
  const ids = rows.map((r) => r.id);
  const counts = new Map<number, number>();
  if (ids.length) {
    const vs = await db
      .select({ questionId: questions.id, versionId: questions.currentVersionId })
      .from(questions)
      .where(inArray(questions.id, ids));
    const vids = vs.map((v) => v.versionId).filter((v): v is number => v !== null);
    if (vids.length) {
      const as = await db.select({ versionId: answers.versionId }).from(answers).where(inArray(answers.versionId, vids));
      const perVersion = new Map<number, number>();
      for (const a of as) perVersion.set(a.versionId, (perVersion.get(a.versionId) ?? 0) + 1);
      for (const v of vs) if (v.versionId !== null) counts.set(v.questionId, perVersion.get(v.versionId) ?? 0);
    }
  }
  return rows.map((r) => ({ ...r, answerCount: counts.get(r.id) ?? 0 }));
}

export async function getQuestion(id: number, db: Db | Tx = getDb()) {
  const [q] = await db.select().from(questions).where(eq(questions.id, id));
  if (!q) return null;
  const [version] = q.currentVersionId === null ? [] : await db.select().from(questionVersions).where(eq(questionVersions.id, q.currentVersionId));
  const rows = version ? await db.select().from(answers).where(eq(answers.versionId, version.id)).orderBy(asc(answers.id)) : [];
  return {
    id: q.id,
    text: version?.text ?? q.text,
    type: version?.type ?? q.type,
    limitText: version ? version.limitText : q.limitText,
    sourceNotes: version ? version.sourceNotes : q.sourceNotes,
    status: q.status,
    version: version ? { id: version.id, version: version.version, approved: version.approvedAt !== null } : null,
    answers: rows.map((a) => ({
      id: a.id,
      canonical: a.canonical,
      aliases: a.aliases,
      level: a.level,
      gemNote: a.gemNote,
      surnameAlone: a.surnameAlone,
    })),
  };
}

type Content = {
  text: string;
  type: string;
  limitText?: string | null;
  sourceNotes?: string | null;
  answers: { canonical: string; aliases?: string[]; level: string; gemNote?: string | null; surnameAlone?: boolean }[];
};

/** The saved form of one answer: what `saveQuestion` would store, so it can be compared with what is stored. */
const answerSig = (a: Content["answers"][number]) =>
  JSON.stringify([a.canonical, a.aliases ?? [], a.level, a.level === "gem" ? (a.gemNote?.trim() || null) : null, a.surnameAlone ?? false]);

/** True when `input` would store exactly what `stored` already holds (answer order and ids do not matter). */
function sameContent(stored: Content, input: Content): boolean {
  return (
    stored.text === input.text &&
    stored.type === input.type &&
    (stored.limitText || null) === (input.limitText || null) &&
    (stored.sourceNotes || null) === (input.sourceNotes || null) &&
    JSON.stringify(stored.answers.map(answerSig).sort()) === JSON.stringify(input.answers.map(answerSig).sort())
  );
}

/**
 * Replaces the question's working version with the given content. An approved current version is copied
 * first (R14); answer ids the client holds from before the copy are mapped onto the copy's ids.
 * Answers without a known id are inserted, stored answers missing from the input are deleted.
 */
export async function saveQuestion(id: number, input: QuestionInput, outer?: Tx): Promise<boolean> {
  const run = async (tx: Tx): Promise<boolean> => {
    // Saving an approved question with nothing changed (the Approve button always saves first) must not copy it:
    // a copy would drop the question to draft, repoint day 0 and invalidate the live days for no reason.
    await tx.select({ id: questions.id }).from(questions).where(eq(questions.id, id)).for("update");
    const current = await getQuestion(id, tx);
    if (current?.version?.approved && sameContent(current, input)) return true;

    const work = await workingVersion(tx, id);
    if (!work) return false;
    const content = { text: input.text, type: input.type, limitText: input.limitText || null, sourceNotes: input.sourceNotes || null };
    // Content belongs to the working version; `questions` mirrors it for the editor list.
    await tx.update(questionVersions).set(content).where(eq(questionVersions.id, work.versionId));
    await tx.update(questions).set(content).where(eq(questions.id, id));

    const stored = await tx.select({ id: answers.id }).from(answers).where(eq(answers.versionId, work.versionId));
    const storedIds = new Set(stored.map((a) => a.id));
    const keep = new Set<number>();
    for (const a of input.answers) {
      const mapped = a.id === undefined ? undefined : (work.idMap.get(a.id) ?? a.id);
      const values = {
        canonical: a.canonical,
        aliases: a.aliases,
        level: a.level,
        gemNote: a.level === "gem" ? (a.gemNote?.trim() || null) : null,
        surnameAlone: a.surnameAlone,
        keys: [] as string[],
      };
      if (mapped !== undefined && storedIds.has(mapped) && !keep.has(mapped)) {
        keep.add(mapped);
        await tx.update(answers).set(values).where(eq(answers.id, mapped));
      } else {
        const [row] = await tx.insert(answers).values({ versionId: work.versionId, ...values }).returning({ id: answers.id });
        keep.add(row.id);
      }
    }
    const drop = [...storedIds].filter((x) => !keep.has(x));
    if (drop.length) await tx.delete(answers).where(inArray(answers.id, drop));
    return true;
  };
  return outer ? run(outer) : getDb().transaction(run);
}

/**
 * What a player's guess would score against the given answer list. `unsaved` is the list as it stands in
 * the editor; without it the stored list is used. Answers get throw-away ids 1..n, only level and name matter here.
 */
export async function testGuess(
  questionId: number,
  guess: string,
  unsaved?: AnswerInput[],
): Promise<{ result: MatchResult; points: number }> {
  const list =
    unsaved ??
    (await getQuestion(questionId))?.answers ??
    [];
  const rows = list.map((a, i) => ({
    id: i + 1,
    canonical: a.canonical,
    aliases: a.aliases ?? [],
    level: a.level,
    surnameAlone: a.surnameAlone ?? false,
  }));
  const { keys } = await buildKeys(rows.map((r) => ({ id: r.id, text: r.canonical, aliases: r.aliases, surnameAlone: r.surnameAlone })));
  const index = buildIndex(rows.map((r) => ({ id: r.id, canonical: r.canonical, level: r.level })), keys);
  const result = match(index, guess);
  return { result, points: result.kind === "reject" ? 0 : LEVEL_POINTS[result.answer.level] };
}
