import Ajv from "ajv";
import { eq } from "drizzle-orm";
import { editorT } from "@/brand/editor";
import { getDb } from "@/db/client";
import { answers, questions, questionVersions } from "@/db/schema";
import type { Level, QuestionType } from "@/lib/scoring";
import draftSchema from "../../../../shared/draft.schema.json";

type DraftAnswer = {
  text: string;
  aliases?: string[];
  level?: Level;
  reason?: string;
  note?: string;
  surnameAlone?: boolean;
};
type DraftQuestion = { text: string; type: QuestionType; limit?: string; sourceNotes?: string; answers: DraftAnswer[] };
type DraftFile = { version: 1; questions: DraftQuestion[] };

const ajv = new Ajv({ allErrors: true });
const validateDraft = ajv.compile<DraftFile>(draftSchema);

/** Answers an editor drafted without a level start at `deep` and are sorted out by hand. */
export const DEFAULT_LEVEL: Level = "deep";

/** Rules that need more than one field: at most one gem, and it has a note. */
function questionErrors(q: DraftQuestion, n: number): string[] {
  const errors: string[] = [];
  const gems = q.answers.filter((a) => a.level === "gem");
  if (gems.length > 1) errors.push(editorT.import.tooManyGems(n, gems.map((g) => `«${g.text}»`).join(", ")));
  for (const g of gems) if (!g.note?.trim()) errors.push(editorT.import.gemNoNote(n, g.text));
  return errors;
}

/**
 * Validates a draft file and creates its questions in `draft` status, each with one unapproved version.
 * A file that fails the schema creates nothing; a question that breaks a cross-field rule is skipped
 * and reported while the others are created.
 */
export async function importDrafts(json: unknown): Promise<{ created: number; errors: string[] }> {
  if (!validateDraft(json)) {
    return {
      created: 0,
      errors: (validateDraft.errors ?? []).map((e) => editorT.import.schema(e.instancePath, e.message ?? "invalid")),
    };
  }
  const errors: string[] = [];
  const good: DraftQuestion[] = [];
  json.questions.forEach((q, i) => {
    const e = questionErrors(q, i + 1);
    if (e.length) errors.push(...e);
    else good.push(q);
  });
  if (good.length === 0) return { created: 0, errors };

  await getDb().transaction(async (tx) => {
    for (const q of good) {
      const [question] = await tx
        .insert(questions)
        .values({ text: q.text, type: q.type, limitText: q.limit ?? null, sourceNotes: q.sourceNotes ?? null, status: "draft" })
        .returning({ id: questions.id });
      const [version] = await tx
        .insert(questionVersions)
        .values({ questionId: question.id, version: 1, text: q.text, type: q.type, limitText: q.limit ?? null, sourceNotes: q.sourceNotes ?? null })
        .returning({ id: questionVersions.id });
      await tx.update(questions).set({ currentVersionId: version.id }).where(eq(questions.id, question.id));
      await tx.insert(answers).values(
        q.answers.map((a) => ({
          versionId: version.id,
          canonical: a.text.trim(),
          aliases: (a.aliases ?? []).map((x) => x.trim()).filter(Boolean),
          level: a.level ?? DEFAULT_LEVEL,
          gemNote: (a.level ?? DEFAULT_LEVEL) === "gem" ? a.note!.trim() : null,
          surnameAlone: a.surnameAlone ?? false,
        })),
      );
    }
  });
  return { created: good.length, errors };
}
