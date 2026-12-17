import { drizzle } from "drizzle-orm/postgres-js";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Drizzle database usable with both postgres-js (prod) and PGlite (tests).
 * Raw `db.execute(sql...)` results differ between drivers (array vs `{ rows }`):
 * always pass them through `rows()`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = PgDatabase<PgQueryResultHKT, typeof schema> & { $client?: any };

let current: Db | undefined;

export function getDb(): Db {
  if (!current) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    current = drizzle(postgres(url, { max: Number(process.env.DB_POOL_MAX) || 10 }), { schema }) as unknown as Db;
  }
  return current;
}

/** Tests inject a PGlite-backed db here. */
export function setDb(db: Db): void {
  current = db;
}

/** Normalises a raw `db.execute` result from postgres-js (array) or PGlite (`{ rows }`). */
export function rows<T = Record<string, unknown>>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === "object" && Array.isArray((res as { rows?: unknown }).rows)) {
    return (res as { rows: T[] }).rows;
  }
  throw new Error("Unrecognised db.execute result shape");
}
