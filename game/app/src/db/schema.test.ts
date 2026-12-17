import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { count, eq, sql } from "drizzle-orm";
import { makeTestDb } from "./testdb";
import { seedDay, type SeedQuestion } from "./testdb";
import { answers, daySlots, finishedRuns, questions, ratings } from "./schema";
import { rows, type Db } from "./client";


const topics = ["реки", "планеты", "композиторы", "столицы", "металлы", "танцы", "острова"];
const fixture: SeedQuestion[] = topics.map((t, i) => ({
  text: `Назовите ${t} (${i})`,
  type: "category",
  answers: [
    { canonical: `a${i}`, level: "obvious", keys: [`a${i}`] },
    { canonical: `b${i}`, level: "rare", keys: [`b${i}`, `bb${i}`] },
    { canonical: `g${i}`, level: "gem", keys: [`g${i}`], gemNote: "редкая находка" },
  ],
}));

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => ({ db, close } = await makeTestDb()));
afterAll(async () => close());

describe("schema", () => {
  it("seedDay fills 7 slots, versions, answers and current_version_id", async () => {
    const ids = await seedDay(db, 1, fixture);
    expect(ids).toHaveLength(7);
    const [{ n }] = await db.select({ n: count() }).from(daySlots).where(eq(daySlots.day, 1));
    expect(n).toBe(7);
    const slots = await db.select().from(daySlots).where(eq(daySlots.day, 1)).orderBy(daySlots.slot);
    expect(slots.map((s) => s.slot)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(slots.map((s) => s.versionId)).toEqual(ids);
    const q = await db.select().from(questions).where(eq(questions.currentVersionId, ids[3]));
    expect(q[0].status).toBe("approved");
    const a = await db.select().from(answers).where(eq(answers.versionId, ids[0]));
    expect(a.map((x) => x.canonical).sort()).toEqual(["a0", "b0", "g0"]);
    expect(a.find((x) => x.level === "rare")!.keys).toEqual(["b0", "bb0"]);
  });

  it("finished_runs is unique per (day, device)", async () => {
    const row = {
      day: 1,
      deviceId: "11111111-1111-4111-8111-111111111111",
      runId: "22222222-2222-4222-8222-222222222222",
      total: 10,
      perQ: [10, 0, 0, 0, 0, 0, 0],
      answerIds: [1],
    };
    await db.insert(finishedRuns).values(row).onConflictDoNothing();
    await db.insert(finishedRuns).values({ ...row, total: 99 }).onConflictDoNothing();
    const r = await db.select().from(finishedRuns);
    expect(r).toHaveLength(1);
    expect(r[0].total).toBe(10);
  });

  it("rejects bad enum / level / star values", async () => {
    await expect(db.execute(sql`insert into questions (text, type, status) values ('x','bogus','draft')`)).rejects.toThrow();
    await expect(db.execute(sql`insert into questions (text, type, status) values ('x','filter','nope')`)).rejects.toThrow();
    await expect(
      db.insert(ratings).values({ day: 1, deviceId: "11111111-1111-4111-8111-111111111111", stars: 6 }),
    ).rejects.toThrow();
  });

  it("rows() normalises raw execute results", async () => {
    expect(rows(await db.execute(sql`select 1 as x`))).toEqual([{ x: 1 }]);
    expect(rows([{ x: 1 }])).toEqual([{ x: 1 }]);
    expect(() => rows(42)).toThrow();
  });
});
