import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { answers, questions, questionVersions } from "@/db/schema";

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Copy-on-write (R14): an approved version is never mutated. The returned version is the one to edit:
 * the current version when it is still unapproved, otherwise a fresh unapproved copy that becomes the
 * question's current version. `idMap` maps answer ids of the version that was copied to the new ones.
 */
export async function workingVersion(
  tx: Tx,
  questionId: number,
): Promise<{ versionId: number; copied: boolean; idMap: Map<number, number> } | null> {
  const [q] = await tx
    .select({ currentVersionId: questions.currentVersionId, status: questions.status })
    .from(questions)
    .where(eq(questions.id, questionId))
    .for("update");
  if (!q || q.currentVersionId === null) return null;
  const [cur] = await tx.select().from(questionVersions).where(eq(questionVersions.id, q.currentVersionId));
  if (!cur.approvedAt) return { versionId: cur.id, copied: false, idMap: new Map() };

  const all = await tx.select({ version: questionVersions.version }).from(questionVersions).where(eq(questionVersions.questionId, questionId));
  const next = Math.max(...all.map((v) => v.version)) + 1;
  const [copy] = await tx
    .insert(questionVersions)
    .values({
      questionId,
      version: next,
      text: cur.text,
      type: cur.type,
      limitText: cur.limitText,
      sourceNotes: cur.sourceNotes,
    })
    .returning({ id: questionVersions.id });

  const idMap = new Map<number, number>();
  const old = await tx.select().from(answers).where(eq(answers.versionId, cur.id)).orderBy(answers.id);
  for (const a of old) {
    const [row] = await tx
      .insert(answers)
      .values({
        versionId: copy.id,
        canonical: a.canonical,
        aliases: a.aliases,
        level: a.level,
        gemNote: a.gemNote,
        surnameAlone: a.surnameAlone,
        keys: a.keys,
      })
      .returning({ id: answers.id });
    idMap.set(a.id, row.id);
  }
  // The working copy is an unapproved edit of a live question.
  await tx.update(questions).set({ currentVersionId: copy.id, status: "draft" }).where(eq(questions.id, questionId));
  return { versionId: copy.id, copied: true, idMap };
}
