import { drizzle } from "drizzle-orm/postgres-js";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import postgres from "postgres";
import * as schema from "./schema";

/** Drizzle database usable with both postgres-js (prod) and PGlite (tests). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = PgDatabase<PgQueryResultHKT, typeof schema> & { $client?: any };

let current: Db | undefined;

export function getDb(): Db {
  if (!current) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    current = drizzle(postgres(url), { schema }) as unknown as Db;
  }
  return current;
}

/** Tests inject a PGlite-backed db here. */
export function setDb(db: Db): void {
  current = db;
}
