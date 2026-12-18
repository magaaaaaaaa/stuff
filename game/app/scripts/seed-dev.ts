/**
 * Seeds the 7 fixed dev questions into day 0 (practice), today and the next 2 days, so a dev always has a
 * playable today whatever LAUNCH_DATE is (a future LAUNCH_DATE seeds days 1-3).
 * Usage: DATABASE_URL=... LAUNCH_DATE=YYYY-MM-DD npx tsx scripts/seed-dev.ts [--yes]
 * Safety: refuses NODE_ENV=production, and refuses unless the database name ends in _dev/_e2e/_test
 * (or --yes is passed). Re-runnable: it replaces the slots of the seeded days (and their finished runs);
 * other data stays.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { inArray } from "drizzle-orm";
import postgres from "postgres";
import { assertSeedAllowed } from "../src/lib/dev-safety";
import { dayNumber } from "../src/lib/day";
import { daySlots, finishedRuns } from "../src/db/schema";
import { seedDay } from "../src/db/testdb";
import type { Db } from "../src/db/client";
import * as schema from "../src/db/schema";
import { DEV_QUESTIONS } from "./dev-questions";

async function main() {
  const url = process.env.DATABASE_URL;
  const launch = process.env.LAUNCH_DATE;
  if (!url) throw new Error("DATABASE_URL is not set");
  if (!launch) throw new Error("LAUNCH_DATE is not set");
  assertSeedAllowed({ databaseUrl: url, nodeEnv: process.env.NODE_ENV, yes: process.argv.includes("--yes") });
  const sql = postgres(url, { max: 1 });
  const db = drizzle(sql, { schema }) as unknown as Db;
  const first = Math.max(1, dayNumber(new Date(), launch));
  const days = [0, first, first + 1, first + 2];
  await db.delete(finishedRuns).where(inArray(finishedRuns.day, days));
  await db.delete(daySlots).where(inArray(daySlots.day, days));
  for (const day of days) await seedDay(db, day, DEV_QUESTIONS);
  console.log(`seeded days ${days.join(", ")} with ${DEV_QUESTIONS.length} questions each`);
  await sql.end();
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
