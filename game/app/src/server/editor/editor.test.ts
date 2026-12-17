/* eslint-disable @typescript-eslint/no-explicit-any -- parsed JSON bodies in assertions */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { setDb, type Db } from "@/db/client";
import { answers, daySlots, questions } from "@/db/schema";
import { makeTestDb } from "@/db/testdb";
import { normalize } from "@/lib/match/normalize";
import type { Level } from "@/lib/scoring";
import { getDay, invalidateDay } from "@/server/daycache";
import { SidecarError, type KeyAnswer } from "@/server/sidecar";
import type { ExploitHits } from "./exploit";

let sidecarDown = false;
vi.mock("@/server/sidecar", async (orig) => {
  const actual = await orig<typeof import("@/server/sidecar")>();
  return {
    ...actual,
    // Stand-in for the pymorphy3 sidecar: one key per text and alias, collisions by shared key.
    buildKeys: async (list: KeyAnswer[]) => {
      if (sidecarDown) throw new actual.SidecarError("Сервис словоформ недоступен");
      const keys: Record<number, string[]> = {};
      const owners = new Map<string, Set<number>>();
      for (const a of list) {
        keys[a.id] = [...new Set([a.text, ...a.aliases].map(normalize))];
        for (const k of keys[a.id]) owners.set(k, (owners.get(k) ?? new Set()).add(a.id));
      }
      const collisions = [...owners].filter(([, ids]) => ids.size > 1).map(([key, ids]) => ({ key, ids: [...ids].sort() }));
      return { keys, collisions };
    },
  };
});

let hits: ExploitHits = { corrections: [], exacts: [] };
vi.mock("./exploit", async (orig) => {
  const actual = await orig<typeof import("./exploit")>();
  return { ...actual, exploitHits: async () => hits };
});

const { importDrafts } = await import("./import");
const { approveQuestion } = await import("./approve");
const { getQuestion, saveQuestion, testGuess } = await import("./questions");
const { makeSession } = await import("./auth");
const { resetLoginLimit } = await import("./loginLimit");
const loginPOST = (await import("@/app/api/editor/login/route")).POST;
const listGET = (await import("@/app/api/editor/questions/route")).GET;
const oneGET = (await import("@/app/api/editor/questions/[id]/route")).GET;
const onePUT = (await import("@/app/api/editor/questions/[id]/route")).PUT;
const testPOST = (await import("@/app/api/editor/questions/[id]/test/route")).POST;
const approvePOST = (await import("@/app/api/editor/questions/[id]/approve/route")).POST;
const importPOST = (await import("@/app/api/editor/import/route")).POST;

process.env.LAUNCH_DATE = "2027-02-01"; // day 1 = 2027-02-01 Astana
const TODAY2 = Date.parse("2027-02-02T10:00:00Z"); // day 2

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await makeTestDb());
  setDb(db);
});
afterAll(() => close());
beforeEach(() => {
  resetLoginLimit();
  hits = { corrections: [], exacts: [] };
  sidecarDown = false;
});

type DA = { text: string; level?: Level; aliases?: string[]; note?: string };
const goodAnswers: DA[] = [
  { text: "Калифорния", level: "obvious" },
  { text: "Техас", level: "solid" },
  { text: "Айова", level: "rare" },
  { text: "Мэн", level: "deep" },
  { text: "Гавайи", level: "gem", note: "Архипелаг" },
];
const draft = (qs: { text?: string; answers?: DA[] }[]) => ({
  version: 1,
  questions: qs.map((q, i) => ({ text: q.text ?? `Вопрос ${i}`, type: "category", answers: q.answers ?? goodAnswers })),
});
async function makeQuestion(a?: DA[]): Promise<number> {
  const r = await importDrafts(draft([{ answers: a }]));
  expect(r).toMatchObject({ created: 1, errors: [] });
  const all = await db.select({ id: questions.id }).from(questions);
  return Math.max(...all.map((x) => x.id));
}
const versionOf = async (qid: number) => (await getQuestion(qid))!.version!.id;

describe("importDrafts", () => {
  it("creates draft questions with one unapproved version; answers without level become deep", async () => {
    const r = await importDrafts(
      draft([{ answers: goodAnswers }, { text: "Второй", answers: [{ text: "Без уровня" }, { text: "Первый", level: "obvious" }] }]),
    );
    expect(r).toEqual({ created: 2, errors: [] });
    const rows = await db.select().from(questions).where(eq(questions.text, "Второй"));
    expect(rows[0].status).toBe("draft");
    const q = (await getQuestion(rows[0].id))!;
    expect(q.version).toMatchObject({ version: 1, approved: false });
    expect(q.answers.find((a) => a.canonical === "Без уровня")!.level).toBe("deep");
  });

  it("reports a gem without a note and skips only that question", async () => {
    const r = await importDrafts(
      draft([{ text: "Плохой", answers: [{ text: "А", level: "gem" }] }, { text: "Хороший", answers: goodAnswers }]),
    );
    expect(r.created).toBe(1);
    expect(r.errors.join("\n")).toContain("gem");
  });

  it("reports more than one gem", async () => {
    const r = await importDrafts(
      draft([{ answers: [{ text: "А", level: "gem", note: "x" }, { text: "Б", level: "gem", note: "y" }] }]),
    );
    expect(r.created).toBe(0);
    expect(r.errors.join("\n")).toContain("gem");
  });

  it("rejects level clever and other schema violations, creating nothing", async () => {
    const r = await importDrafts(draft([{ answers: [{ text: "А", level: "clever" as Level }] }]));
    expect(r.created).toBe(0);
    expect(r.errors[0]).toContain("/questions/0/answers/0/level");
    expect((await importDrafts({ version: 2, questions: [] })).created).toBe(0);
    expect((await importDrafts("nope")).created).toBe(0);
    expect((await importDrafts({ version: 1, questions: [{ text: "Т", type: "quiz", answers: [{ text: "А" }] }] })).created).toBe(0);
  });
});

describe("approveQuestion", () => {
  it("approves a good question: keys stored, approved_at set, status approved", async () => {
    const id = await makeQuestion();
    const r = await approveQuestion(id, { now: TODAY2 });
    expect(r).toMatchObject({ ok: true });
    const q = (await getQuestion(id))!;
    expect(q.status).toBe("approved");
    expect(q.version!.approved).toBe(true);
    const rows = await db.select().from(answers).where(eq(answers.versionId, q.version!.id));
    expect(rows.find((a) => a.canonical === "Калифорния")!.keys).toEqual(["калифорния"]);
    expect(rows.every((a) => a.keys.length > 0)).toBe(true);
  });

  it("blocks two gems, a missing note, no obvious", async () => {
    const id = await makeQuestion();
    const q = (await getQuestion(id))!;
    const body = (mut: (a: any[]) => void) => {
      const list = q.answers.map((a) => ({ ...a }));
      mut(list);
      return { text: q.text, type: q.type, answers: list };
    };
    await saveQuestion(id, body((l) => (l.find((a) => a.canonical === "Мэн").level = "gem")) as any);
    let r = await approveQuestion(id, { now: TODAY2 });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.errors.join("|")).toContain("gem");

    const q2 = (await getQuestion(id))!;
    await saveQuestion(id, { text: q2.text, type: q2.type, answers: q2.answers.map((a) => ({ ...a, level: a.level === "gem" && a.canonical === "Мэн" ? "deep" : a.level, gemNote: null })) } as any);
    r = await approveQuestion(id, { now: TODAY2 });
    expect(!r.ok && r.errors.join("|")).toContain("заметки");

    const q3 = (await getQuestion(id))!;
    await saveQuestion(id, { text: q3.text, type: q3.type, answers: q3.answers.map((a) => ({ ...a, gemNote: "ok", level: a.level === "obvious" ? "solid" : a.level })) } as any);
    r = await approveQuestion(id, { now: TODAY2 });
    expect(!r.ok && r.errors.join("|")).toContain("obvious");
    expect((await getQuestion(id))!.version!.approved).toBe(false);
  });

  it("blocks a key shared by two answers, naming the key", async () => {
    const id = await makeQuestion([
      { text: "Вашингтон", level: "obvious" },
      { text: "Другой", level: "solid", aliases: ["вашингтон"] },
      { text: "Жемчуг", level: "gem", note: "n" },
    ]);
    const r = await approveQuestion(id, { now: TODAY2 });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.errors.join("|")).toContain("«вашингтон»");
  });

  it("approves answers one typo apart (Иран/Ирак) and reports a warning", async () => {
    const id = await makeQuestion([
      { text: "Иран", level: "obvious" },
      { text: "Ирак", level: "solid" },
      { text: "Жемчуг", level: "gem", note: "n" },
    ]);
    const r = await approveQuestion(id, { now: TODAY2 });
    expect(r.ok).toBe(true);
    expect(r.ok && r.warnings.join("|")).toMatch(/Иран.*Ирак|Ирак.*Иран/);
    expect((await getQuestion(id))!.version!.approved).toBe(true);
  });

  it("surfaces a sidecar outage as an error (route: 503)", async () => {
    const id = await makeQuestion();
    sidecarDown = true;
    await expect(approveQuestion(id, { now: TODAY2 })).rejects.toBeInstanceOf(SidecarError);
  });

  it("blocks on exploit corrections and on unacknowledged exact hits", async () => {
    const id = await makeQuestion();
    const aid = (await getQuestion(id))!.answers[0].id;
    hits = { corrections: [{ probe: "иван", answerId: aid, canonical: "Калифорния", level: "obvious" }], exacts: [] };
    let r = await approveQuestion(id, { now: TODAY2 });
    expect(!r.ok && r.errors.join("|")).toContain("«иван»");

    const exact = { probe: "россия", answerId: aid, canonical: "Калифорния", level: "obvious" as Level };
    hits = { corrections: [], exacts: [exact] };
    r = await approveQuestion(id, { now: TODAY2 });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.pendingExacts).toEqual([exact]);
    r = await approveQuestion(id, { now: TODAY2, acknowledged: [{ probe: "россия", answerId: aid }] });
    expect(r.ok).toBe(true);
  });

  it("copy-on-write: a past slot keeps the old version, a future slot follows the new one", async () => {
    const id = await makeQuestion();
    const first = await approveQuestion(id, { now: TODAY2 });
    expect(first.ok).toBe(true);
    const v1 = await versionOf(id);
    await db.insert(daySlots).values([
      { day: 1, slot: 0, versionId: v1 },
      { day: 2, slot: 0, versionId: v1 }, // today
      { day: 3, slot: 0, versionId: v1 },
      { day: 0, slot: 0, versionId: v1 }, // practice
    ]);
    const approvedAnswers = await db.select().from(answers).where(eq(answers.versionId, v1));
    expect((await getDay(3))![0].versionId).toBe(v1); // warm the cache
    expect((await getDay(0))![0].versionId).toBe(v1);

    const q = (await getQuestion(id))!;
    const edited = q.answers.map((a) => ({ ...a, level: a.canonical === "Техас" ? ("rare" as const) : a.level }));
    await saveQuestion(id, { text: q.text, type: q.type, answers: edited });

    // The approved version is untouched; the edit lives on an unapproved copy.
    expect(await db.select().from(answers).where(eq(answers.versionId, v1))).toEqual(approvedAnswers);
    const v2 = await versionOf(id);
    expect(v2).not.toBe(v1);
    expect((await getQuestion(id))!.version).toMatchObject({ version: 2, approved: false });

    const r = await approveQuestion(id, { now: TODAY2 });
    expect(r).toEqual({ ok: true, versionId: v2, warnings: [] });
    const slots = await db.select().from(daySlots).orderBy(daySlots.day);
    const byDay = Object.fromEntries(slots.map((s) => [s.day, s.versionId]));
    expect(byDay[1]).toBe(v1);
    expect(byDay[2]).toBe(v1);
    expect(byDay[3]).toBe(v2);
    expect(byDay[0]).toBe(v2); // practice is repointed too
    expect((await getDay(3))![0].versionId).toBe(v2); // cache was invalidated
    expect((await getDay(0))![0].versionId).toBe(v2);
    invalidateDay(3);
    invalidateDay(0);
  });

  it("is idempotent for an already approved version", async () => {
    const id = await makeQuestion();
    const a = await approveQuestion(id, { now: TODAY2 });
    const b = await approveQuestion(id, { now: TODAY2 });
    expect(b).toEqual(a);
  });
});

describe("saveQuestion", () => {
  it("updates, inserts and deletes answers of an unapproved version in place", async () => {
    const id = await makeQuestion();
    const q = (await getQuestion(id))!;
    const keepId = q.answers[0].id;
    await saveQuestion(id, {
      text: "Новый текст",
      type: "property",
      answers: [
        { id: keepId, canonical: "Калифорния!", aliases: ["кали"], level: "obvious", surnameAlone: false },
        { canonical: "Новый", aliases: [], level: "gem", gemNote: "заметка", surnameAlone: false },
      ],
    });
    const after = (await getQuestion(id))!;
    expect(after.text).toBe("Новый текст");
    expect(after.version!.id).toBe(q.version!.id);
    expect(after.answers).toHaveLength(2);
    expect(after.answers[0]).toMatchObject({ id: keepId, canonical: "Калифорния!", aliases: ["кали"] });
    expect(after.answers[1]).toMatchObject({ level: "gem", gemNote: "заметка" });
  });

  it("maps client answer ids through a copy-on-write", async () => {
    const id = await makeQuestion();
    await approveQuestion(id, { now: TODAY2 });
    const q = (await getQuestion(id))!;
    await saveQuestion(id, { text: q.text, type: q.type, answers: q.answers.map((a) => ({ ...a, canonical: a.canonical + "я" })) });
    const after = (await getQuestion(id))!;
    expect(after.answers).toHaveLength(q.answers.length);
    expect(after.answers.every((a) => !q.answers.some((o) => o.id === a.id))).toBe(true);
    expect(after.answers.map((a) => a.canonical)).toEqual(q.answers.map((a) => a.canonical + "я"));
    expect(after.status).toBe("draft");
  });
});

describe("question content is versioned", () => {
  it("an unapproved text edit stays off live days; approval moves future days and practice only", async () => {
    const id = await makeQuestion();
    await approveQuestion(id, { now: TODAY2 });
    const v1 = await versionOf(id);
    await db.insert(daySlots).values([
      { day: 2, slot: 1, versionId: v1 }, // today
      { day: 3, slot: 1, versionId: v1 },
      { day: 0, slot: 1, versionId: v1 },
    ]);
    const original = (await getQuestion(id))!.text;
    for (const d of [0, 2, 3]) invalidateDay(d);

    const q = (await getQuestion(id))!;
    await saveQuestion(id, { text: "Новая формулировка", type: "wordplay", limitText: "лимит", answers: q.answers });
    for (const d of [0, 2, 3]) invalidateDay(d); // even after a cache reload (restart) nothing leaks
    for (const d of [0, 2, 3]) expect((await getDay(d))!.find((x) => x.slot === 1)).toMatchObject({ text: original, type: "category" });
    expect(await getQuestion(id)).toMatchObject({ text: "Новая формулировка", type: "wordplay", limitText: "лимит" });
    expect((await db.select().from(questions).where(eq(questions.id, id)))[0].text).toBe("Новая формулировка");

    expect((await approveQuestion(id, { now: TODAY2 })).ok).toBe(true);
    for (const d of [0, 2, 3]) invalidateDay(d);
    expect((await getDay(3))!.find((x) => x.slot === 1)).toMatchObject({ text: "Новая формулировка", type: "wordplay" });
    expect((await getDay(0))!.find((x) => x.slot === 1)!.text).toBe("Новая формулировка");
    expect((await getDay(2))!.find((x) => x.slot === 1)!.text).toBe(original);
  });

  it("saving an unapproved version edits it in place", async () => {
    const id = await makeQuestion();
    const q = (await getQuestion(id))!;
    await saveQuestion(id, { text: "Правка", type: q.type, answers: q.answers });
    const after = (await getQuestion(id))!;
    expect(after.version!.id).toBe(q.version!.id);
    expect(after.text).toBe("Правка");
  });
});

describe("testGuess", () => {
  it("a typo is a correction to the answer, an exact form is exact, junk is rejected", async () => {
    const id = await makeQuestion();
    const c = await testGuess(id, "Калифорня");
    expect(c.result).toMatchObject({ kind: "correction", answer: { canonical: "Калифорния" } });
    expect(c.points).toBe(10);
    expect((await testGuess(id, "гавайи")).result.kind).toBe("exact");
    expect((await testGuess(id, "гавайи")).points).toBe(100);
    expect(await testGuess(id, "ъъъ")).toEqual({ result: { kind: "reject" }, points: 0 });
  });

  it("uses the unsaved list when given", async () => {
    const id = await makeQuestion();
    const r = await testGuess(id, "Зимбабве", [
      { canonical: "Зимбабве", aliases: [], level: "rare", surnameAlone: false },
    ]);
    expect(r).toMatchObject({ result: { kind: "exact" }, points: 60 });
  });
});

describe("editor API", () => {
  const cookie = () => ({ cookie: `editor_session=${makeSession()}` });
  const ctx = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });
  const req = (path: string, init: RequestInit & { headers?: Record<string, string> } = {}) =>
    new Request(`http://localhost${path}`, init);
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    req(path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

  beforeAll(() => {
    process.env.EDITOR_PASSWORD = "correct horse";
  });

  it("every editor endpoint answers 401 without a session cookie", async () => {
    const id = await makeQuestion();
    const calls = [
      listGET(req("/api/editor/questions")),
      oneGET(req(`/api/editor/questions/${id}`), ctx(id)),
      onePUT(req(`/api/editor/questions/${id}`, { method: "PUT", body: "{}" }), ctx(id)),
      testPOST(post(`/api/editor/questions/${id}/test`, { guess: "а" }), ctx(id)),
      approvePOST(post(`/api/editor/questions/${id}/approve`, {}), ctx(id)),
      importPOST(post("/api/editor/import", { draft: draft([{}]) })),
    ];
    for (const res of await Promise.all(calls)) expect(res.status).toBe(401);
  });

  it("rejects forged, tampered and expired cookies", async () => {
    const good = makeSession();
    const [exp, mac] = good.split(".");
    for (const value of ["", "abc", `${exp}.${mac}x`, `${Number(exp) + 1}.${mac}`, makeSession(Date.now() - 31 * 24 * 3600_000)]) {
      const res = await listGET(req("/api/editor/questions", { headers: { cookie: `editor_session=${value}` } }));
      expect(res.status).toBe(401);
    }
  });

  it("login: wrong password 401, right password sets a hardened cookie that works", async () => {
    expect((await loginPOST(post("/api/editor/login", { password: "nope" }))).status).toBe(401);
    const ok = await loginPOST(post("/api/editor/login", { password: "correct horse" }));
    expect(ok.status).toBe(200);
    const setCookie = ok.headers.get("set-cookie")!;
    expect(setCookie).toMatch(/^editor_session=/);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Path=/");
    const value = setCookie.split(";")[0];
    expect((await listGET(req("/api/editor/questions", { headers: { cookie: value } }))).status).toBe(200);
  });

  it("login never succeeds when EDITOR_PASSWORD is unset, even with an empty password", async () => {
    const saved = process.env.EDITOR_PASSWORD;
    delete process.env.EDITOR_PASSWORD;
    try {
      expect((await loginPOST(post("/api/editor/login", { password: "" }))).status).toBe(401);
      expect((await loginPOST(post("/api/editor/login", { password: "undefined" }))).status).toBe(401);
      const res = await listGET(req("/api/editor/questions", { headers: { cookie: `editor_session=${makeSession()}` } }));
      expect(res.status).toBe(401);
    } finally {
      process.env.EDITOR_PASSWORD = saved;
    }
  });

  it("login is rate limited per IP", async () => {
    const h = { "x-forwarded-for": "203.0.113.77" };
    const codes: number[] = [];
    for (let i = 0; i < 12; i++) codes.push((await loginPOST(post("/api/editor/login", { password: "x" }, h))).status);
    expect(codes.slice(0, 10).every((c) => c === 401)).toBe(true);
    expect(codes.slice(10)).toEqual([429, 429]);
  });

  it("a global failed-login limit holds against rotating X-Forwarded-For", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 32; i++) {
      codes.push((await loginPOST(post("/api/editor/login", { password: "x" }, { "x-forwarded-for": `198.51.100.${i}` }))).status);
    }
    expect(codes.slice(0, 30).every((c) => c === 401)).toBe(true);
    expect(codes.slice(30)).toEqual([429, 429]);
    // Even the right password is refused for the rest of the window.
    expect((await loginPOST(post("/api/editor/login", { password: "correct horse" }, { "x-forwarded-for": "192.0.2.1" }))).status).toBe(429);
  });

  it("rejects cross-site state-changing requests, even with a valid session", async () => {
    const id = await makeQuestion();
    const evil = { ...cookie(), origin: "https://evil.example", host: "localhost" };
    expect((await approvePOST(post(`/api/editor/questions/${id}/approve`, {}, evil), ctx(id))).status).toBe(403);
    const site = { ...cookie(), "sec-fetch-site": "cross-site" };
    expect((await approvePOST(post(`/api/editor/questions/${id}/approve`, {}, site), ctx(id))).status).toBe(403);
    expect((await loginPOST(post("/api/editor/login", { password: "correct horse" }, { "sec-fetch-site": "cross-site" }))).status).toBe(403);
    const same = { ...cookie(), "sec-fetch-site": "same-origin" };
    expect((await approvePOST(post(`/api/editor/questions/${id}/approve`, {}, same), ctx(id))).status).toBe(200);
  });

  it("full flow over the API: import, list, get, save, test, approve", async () => {
    const h = cookie();
    const imp = await importPOST(post("/api/editor/import", { draft: draft([{ text: "Через API" }]) }, h));
    expect(await imp.json()).toEqual({ created: 1, errors: [] });
    const list: any = await (await listGET(req("/api/editor/questions?status=draft", { headers: h }))).json();
    const item = list.questions.find((x: any) => x.text === "Через API");
    expect(item).toMatchObject({ status: "draft", answerCount: 5 });
    const got: any = await (await oneGET(req(`/api/editor/questions/${item.id}`, { headers: h }), ctx(item.id))).json();
    const body = { text: got.text, type: got.type, answers: got.answers };
    const put = await onePUT(req(`/api/editor/questions/${item.id}`, { method: "PUT", headers: { ...h, "content-type": "application/json" }, body: JSON.stringify(body) }), ctx(item.id));
    expect(put.status).toBe(200);
    const test: any = await (await testPOST(post(`/api/editor/questions/${item.id}/test`, { guess: "Техаз", answers: got.answers }, h), ctx(item.id))).json();
    expect(test.result.kind).toBe("correction");
    const ok: any = await (await approvePOST(post(`/api/editor/questions/${item.id}/approve`, {}, h), ctx(item.id))).json();
    expect(ok.ok).toBe(true);
  });

  it("returns 422 with the errors and 503 when the sidecar is down; 400/404 for bad input", async () => {
    const h = cookie();
    const id = await makeQuestion([{ text: "Один", level: "obvious" }]);
    const bad = await approvePOST(post(`/api/editor/questions/${id}/approve`, {}, h), ctx(id));
    expect(bad.status).toBe(422);
    expect(((await bad.json()) as any).errors.length).toBeGreaterThan(0);
    sidecarDown = true;
    const down = await approvePOST(post(`/api/editor/questions/${id}/approve`, {}, h), ctx(id));
    expect(down.status).toBe(503);
    expect(((await down.json()) as any).error).toBe("sidecar_down");
    expect((await oneGET(req("/api/editor/questions/abc", { headers: h }), ctx("abc"))).status).toBe(400);
    expect((await oneGET(req("/api/editor/questions/99999", { headers: h }), ctx(99999))).status).toBe(404);
    const levelClever = { text: "т", type: "category", answers: [{ canonical: "а", level: "clever" }] };
    expect((await onePUT(req(`/api/editor/questions/${id}`, { method: "PUT", headers: { ...h, "content-type": "application/json" }, body: JSON.stringify(levelClever) }), ctx(id))).status).toBe(400);
  });
});
