/**
 * Seeds today's round and the practice round (day 0) with the 7 fixed dev questions.
 * Usage: DATABASE_URL=... LAUNCH_DATE=YYYY-MM-DD npx tsx scripts/seed-dev.ts
 * Re-runnable: it replaces the slots of the seeded days (and their finished runs); other data stays.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { inArray } from "drizzle-orm";
import postgres from "postgres";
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
  const sql = postgres(url, { max: 1 });
  const db = drizzle(sql, { schema }) as unknown as Db;
  const today = dayNumber(new Date(), launch);
  const days = today >= 1 ? [0, today] : [0];
  await db.delete(finishedRuns).where(inArray(finishedRuns.day, days));
  await db.delete(daySlots).where(inArray(daySlots.day, days));
  for (const day of days) await seedDay(db, day, DEV_QUESTIONS);
  console.log(`seeded days ${days.join(", ")} with ${DEV_QUESTIONS.length} questions each`);
  await sql.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
