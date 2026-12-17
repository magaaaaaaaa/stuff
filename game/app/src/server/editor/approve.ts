import { and, asc, eq, gt, ne, or } from "drizzle-orm";
import { editorT } from "@/brand/editor";
import { getDb } from "@/db/client";
import { answers, daySlots, questions, questionVersions } from "@/db/schema";
import { ackKey, exploitHits, loadProbes, type ExactAck, type ExploitHit } from "@/lib/match/exploit";
import { buildIndex, findKeyConflicts } from "@/lib/match/matcher";
import { currentDay } from "@/server/api";
import { invalidateDay } from "@/server/daycache";
import { buildKeys } from "@/server/sidecar";
import { getQuestion } from "./questions";

export type ApproveResult =
  | { ok: true; versionId: number; warnings: string[] }
  | { ok: false; errors: string[]; warnings: string[]; pendingExacts?: ExploitHit[] };

const t = editorT.approve;

function fingerprint(rows: { id: number; canonical: string; aliases: string[]; level: string; gemNote: string | null; surnameAlone: boolean }[]): string {
  return JSON.stringify(
    [...rows].sort((a, b) => a.id - b.id).map((a) => [a.id, a.canonical, a.aliases, a.level, a.gemNote, a.surnameAlone]),
  );
}

/**
 * Approves the question's working version: checks it, stores the match keys on every answer, stamps
 * `approved_at`, and repoints scheduled days after today and the practice round (day 0); days 1..today keep the
 * version they already hold, so a running round never changes under players. `acknowledged` lists the
 * exploit-check exact hits the editor ticked, matched by (probe, canonical) as real answers.
 */
export async function approveQuestion(
  questionId: number,
  opts: { acknowledged?: ExactAck[]; now?: number } = {},
): Promise<ApproveResult> {
  const q = await getQuestion(questionId);
  if (!q) return { ok: false, errors: [t.notFound], warnings: [] };
  if (!q.version) return { ok: false, errors: [t.noVersion], warnings: [] };
  if (q.version.approved) return { ok: true, versionId: q.version.id, warnings: [] };
  const versionId = q.version.id;

  const errors: string[] = [];
  const warnings: string[] = [];
  if (q.answers.length === 0) errors.push(t.noAnswers);
  const gems = q.answers.filter((a) => a.level === "gem");
  if (gems.length !== 1) errors.push(t.gemCount(gems.length));
  else if (!gems[0].gemNote?.trim()) errors.push(t.gemNoNote);
  if (q.answers.length > 0 && !q.answers.some((a) => a.level === "obvious")) errors.push(t.noObvious);
  if (q.answers.some((a) => !a.canonical.trim())) errors.push(t.emptyAnswer);

  let keys: Record<number, string[]> = {};
  let pendingExacts: ExploitHit[] | undefined;
  if (q.answers.length > 0) {
    const built = await buildKeys(
      q.answers.map((a) => ({ id: a.id, text: a.canonical, aliases: a.aliases, surnameAlone: a.surnameAlone })),
    );
    keys = built.keys;
    const name = new Map(q.answers.map((a) => [a.id, a.canonical]));
    const infos = q.answers.map((a) => ({ id: a.id, canonical: a.canonical, level: a.level }));
    const index = buildIndex(infos, keys);
    const conflicts = findKeyConflicts(index);

    // Exact collisions from the sidecar and from the matcher index, merged per key.
    const shared = new Map<string, Set<number>>();
    const share = (key: string, ids: number[]) => {
      const s = shared.get(key) ?? new Set<number>();
      for (const id of ids) s.add(id);
      shared.set(key, s);
    };
    for (const c of built.collisions) share(c.key, c.ids);
    for (const c of conflicts) if (c.distance === 0) share(c.keyA, [c.a, c.b]);
    for (const [key, ids] of shared) errors.push(t.collision(key, [...ids].sort((x, y) => x - y).map((id) => name.get(id) ?? String(id))));
    for (const c of conflicts) {
      if (c.distance === 1) warnings.push(t.nearKeys(name.get(c.a) ?? String(c.a), name.get(c.b) ?? String(c.b), c.keyA, c.keyB));
    }

    // Probes run against the keys the sidecar just returned, exactly as /api/guess would match them.
    const hits = exploitHits(index, loadProbes());
    for (const h of hits) if (h.kind === "correction") errors.push(t.correctionHit(h.probe, h.canonical));
    const acked = new Set((opts.acknowledged ?? []).map(ackKey));
    const open = hits.filter((h) => h.kind === "exact" && !acked.has(ackKey(h)));
    for (const h of open) errors.push(t.exactHit(h.probe, h.canonical));
    if (open.length) pendingExacts = open;
  }
  if (errors.length) return { ok: false, errors, warnings, ...(pendingExacts ? { pendingExacts } : {}) };

  const today = currentDay(opts.now);
  const snapshot = fingerprint(q.answers);
  const days = await getDb().transaction(async (tx): Promise<number[] | null> => {
    const [row] = await tx
      .select({ currentVersionId: questions.currentVersionId })
      .from(questions)
      .where(eq(questions.id, questionId))
      .for("update");
    if (!row || row.currentVersionId !== versionId) return null;
    const rows = await tx.select().from(answers).where(eq(answers.versionId, versionId)).orderBy(asc(answers.id));
    if (fingerprint(rows) !== snapshot) return null;

    for (const a of rows) await tx.update(answers).set({ keys: keys[a.id] ?? [] }).where(eq(answers.id, a.id));
    await tx.update(questionVersions).set({ approvedAt: new Date() }).where(eq(questionVersions.id, versionId));
    await tx.update(questions).set({ status: "approved" }).where(eq(questions.id, questionId));

    const stale = await tx
      .select({ day: daySlots.day, slot: daySlots.slot })
      .from(daySlots)
      .innerJoin(questionVersions, eq(questionVersions.id, daySlots.versionId))
      .where(and(eq(questionVersions.questionId, questionId), or(gt(daySlots.day, today), eq(daySlots.day, 0)), ne(daySlots.versionId, versionId)));
    for (const s of stale) {
      await tx.update(daySlots).set({ versionId }).where(and(eq(daySlots.day, s.day), eq(daySlots.slot, s.slot)));
    }
    return [...new Set(stale.map((s) => s.day))];
  });
  if (days === null) return { ok: false, errors: [t.changedMeanwhile], warnings: [] };
  for (const d of days) invalidateDay(d);
  return { ok: true, versionId, warnings };
}
