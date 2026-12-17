import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import type { QuestionType, Level } from "@/lib/scoring";
import type { Db } from "./client";
import * as schema from "./schema";

const MIGRATIONS_DIR = path.resolve(__dirname, "../../drizzle");

let migrationSql: string[] | undefined;
function loadMigrations(): string[] {
  if (!migrationSql) {
    migrationSql = readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .flatMap((f) =>
        readFileSync(path.join(MIGRATIONS_DIR, f), "utf8")
          .split("--> statement-breakpoint")
          .map((s) => s.trim())
          .filter(Boolean),
      );
  }
  return migrationSql;
}

/** Fresh in-memory PGlite with all migrations applied. */
export async function makeTestDb(): Promise<{ db: Db; close: () => Promise<void> }> {
  const client = new PGlite();
  for (const stmt of loadMigrations()) await client.exec(stmt);
  const db = drizzle(client, { schema }) as unknown as Db;
  return { db, close: () => client.close() };
}

export type SeedQuestion = {
  text: string;
  type: QuestionType;
  answers: { canonical: string; level: Level; keys: string[]; gemNote?: string }[];
};

/** Creates approved questions + versions + answers and fills day slots 0..6. Returns version ids in slot order. */
export async function seedDay(db: Db, day: number, qs: SeedQuestion[]): Promise<number[]> {
  const versionIds: number[] = [];
  await db.transaction(async (tx) => {
    for (const [slot, q] of qs.entries()) {
      const [question] = await tx
        .insert(schema.questions)
        .values({ text: q.text, type: q.type, status: "approved" })
        .returning({ id: schema.questions.id });
      const [version] = await tx
        .insert(schema.questionVersions)
        .values({ questionId: question.id, version: 1, text: q.text, type: q.type, approvedAt: new Date() })
        .returning({ id: schema.questionVersions.id });
      await tx.update(schema.questions).set({ currentVersionId: version.id }).where(eq(schema.questions.id, question.id));
      if (q.answers.length) {
        await tx.insert(schema.answers).values(
          q.answers.map((a) => ({
            versionId: version.id,
            canonical: a.canonical,
            level: a.level,
            keys: a.keys,
            gemNote: a.gemNote ?? null,
          })),
        );
      }
      await tx.insert(schema.daySlots).values({ day, slot, versionId: version.id });
      versionIds.push(version.id);
    }
  });
  return versionIds;
}
