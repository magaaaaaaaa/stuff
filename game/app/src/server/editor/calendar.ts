import { and, asc, between, eq, inArray, isNotNull, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { daySlots, questionVersions } from "@/db/schema";
import { DAY_OFFSET_MS, dayResetAt } from "@/lib/day";
import type { QuestionType } from "@/lib/scoring";
import { launchDate } from "@/server/api";
import { invalidateDay } from "@/server/daycache";
import { bufferDays, checkMix } from "./mix";

export const SLOTS_PER_DAY = 7;
export const GRID_DAYS = 60;
export const MIN_BUFFER_DAYS = 14;

export type PickableVersion = { versionId: number; questionId: number; text: string; type: QuestionType };

/** The newest approved version of every question that has one (an unapproved working copy does not count). */
export async function newestApproved(): Promise<PickableVersion[]> {
  const rows = await getDb()
    .select({
      versionId: questionVersions.id,
      questionId: questionVersions.questionId,
      version: questionVersions.version,
      text: questionVersions.text,
      type: questionVersions.type,
    })
    .from(questionVersions)
    .where(isNotNull(questionVersions.approvedAt));
  const best = new Map<number, (typeof rows)[number]>();
  for (const r of rows) {
    const cur = best.get(r.questionId);
    if (!cur || r.version > cur.version) best.set(r.questionId, r);
  }
  return [...best.values()]
    .sort((a, b) => b.questionId - a.questionId)
    .map(({ versionId, questionId, text, type }) => ({ versionId, questionId, text, type }));
}

/** `YYYY-MM-DD` of the Astana calendar date of a day number. */
function dayDate(day: number): string {
  return new Date(dayResetAt(day - 1, launchDate()).getTime() + DAY_OFFSET_MS).toISOString().slice(0, 10);
}

/** Practice (day 0) and the 60 days after today, with their slots, mix warnings and the buffer. */
export async function getCalendar(today: number) {
  const first = today + 1;
  const last = today + GRID_DAYS;
  const rows = await getDb()
    .select({
      day: daySlots.day,
      slot: daySlots.slot,
      versionId: daySlots.versionId,
      text: questionVersions.text,
      type: questionVersions.type,
    })
    .from(daySlots)
    .innerJoin(questionVersions, eq(questionVersions.id, daySlots.versionId))
    .where(or(eq(daySlots.day, 0), between(daySlots.day, first, last)))
    .orderBy(asc(daySlots.day), asc(daySlots.slot));

  const byDay = new Map<number, typeof rows>();
  for (const r of rows) byDay.set(r.day, [...(byDay.get(r.day) ?? []), r]);

  const dayNumbers = [0, ...Array.from({ length: GRID_DAYS }, (_, i) => first + i)];
  const days = dayNumbers.map((day) => {
    const slots = (byDay.get(day) ?? []).map(({ slot, versionId, text, type }) => ({ slot, versionId, text, type }));
    const full = slots.length === SLOTS_PER_DAY;
    return { day, date: day === 0 ? null : dayDate(day), slots, full, warnings: full ? checkMix(slots.map((s) => s.type)) : [] };
  });
  const buffer = bufferDays(today, days.filter((d) => d.full && d.day > 0).map((d) => d.day));
  return { today, days, bufferDays: buffer, lowBuffer: buffer < MIN_BUFFER_DAYS, approved: await newestApproved() };
}

export type SetDayResult = { ok: true } | { ok: false; reason: "past" | "invalid" };

/**
 * Replaces a day's 7 slots. Day 0 (practice) is always editable; any other day must be after today.
 * Every id must be the newest approved version of its question, and no question may appear twice.
 */
export async function setDay(day: number, versionIds: number[], today: number): Promise<SetDayResult> {
  if (day !== 0 && day <= today) return { ok: false, reason: "past" };
  if (versionIds.length !== SLOTS_PER_DAY) return { ok: false, reason: "invalid" };
  const ok = await getDb().transaction(async (tx) => {
    const chosen = await tx.select().from(questionVersions).where(inArray(questionVersions.id, versionIds));
    if (new Set(versionIds).size !== SLOTS_PER_DAY || chosen.length !== SLOTS_PER_DAY) return false;
    if (new Set(chosen.map((v) => v.questionId)).size !== SLOTS_PER_DAY) return false;
    if (chosen.some((v) => v.approvedAt === null)) return false;
    const siblings = await tx
      .select({ questionId: questionVersions.questionId, version: questionVersions.version })
      .from(questionVersions)
      .where(and(inArray(questionVersions.questionId, chosen.map((v) => v.questionId)), isNotNull(questionVersions.approvedAt)));
    for (const v of chosen) {
      if (siblings.some((s) => s.questionId === v.questionId && s.version > v.version)) return false;
    }
    await tx.delete(daySlots).where(eq(daySlots.day, day));
    await tx.insert(daySlots).values(versionIds.map((versionId, slot) => ({ day, slot, versionId })));
    return true;
  });
  if (!ok) return { ok: false, reason: "invalid" };
  invalidateDay(day);
  return { ok: true };
}
