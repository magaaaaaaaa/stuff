import { sql } from "drizzle-orm";
import { LEVELS, QUESTION_TYPES } from "@/lib/scoring";
import {
  bigint,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
  boolean,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const questionStatus = pgEnum("question_status", ["draft", "review", "approved"]);
export const questionType = pgEnum("question_type", QUESTION_TYPES);
export const answerLevel = pgEnum("answer_level", LEVELS);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const questions = pgTable("questions", {
  id: serial("id").primaryKey(),
  text: text("text").notNull(),
  type: questionType("type").notNull(),
  limitText: text("limit_text"),
  sourceNotes: text("source_notes"),
  status: questionStatus("status").notNull().default("draft"),
  currentVersionId: integer("current_version_id"),
  createdAt: createdAt(),
});

export const questionVersions = pgTable(
  "question_versions",
  {
    id: serial("id").primaryKey(),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id),
    version: integer("version").notNull(),
    // Question content is versioned like the answers; `questions.text/type` only mirror the working version.
    text: text("text").notNull(),
    type: questionType("type").notNull(),
    limitText: text("limit_text"),
    sourceNotes: text("source_notes"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
  },
  (t) => [unique("question_versions_question_version").on(t.questionId, t.version)],
);

export const answers = pgTable(
  "answers",
  {
    id: serial("id").primaryKey(),
    versionId: integer("version_id")
      .notNull()
      .references(() => questionVersions.id),
    canonical: text("canonical").notNull(),
    aliases: text("aliases").array().notNull().default(sql`'{}'::text[]`),
    level: answerLevel("level").notNull(),
    gemNote: text("gem_note"),
    surnameAlone: boolean("surname_alone").notNull().default(false),
    keys: text("keys").array().notNull().default(sql`'{}'::text[]`),
  },
  (t) => [index("answers_version_idx").on(t.versionId)],
);

export const daySlots = pgTable(
  "day_slots",
  {
    day: integer("day").notNull(),
    slot: integer("slot").notNull(),
    versionId: integer("version_id")
      .notNull()
      .references(() => questionVersions.id),
  },
  (t) => [primaryKey({ columns: [t.day, t.slot] }), check("day_slots_slot_range", sql`${t.slot} between 0 and 6`)],
);

export const finishedRuns = pgTable(
  "finished_runs",
  {
    day: integer("day").notNull(),
    deviceId: uuid("device_id").notNull(),
    runId: uuid("run_id").notNull(),
    total: integer("total").notNull(),
    perQ: integer("per_q").array().notNull(),
    answerIds: integer("answer_ids").array().notNull(),
    /** False for runs past a client's daily cap: they get their score back but stay out of the chart and stats. */
    counted: boolean("counted").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    unique("finished_runs_day_device").on(t.day, t.deviceId),
    index("finished_runs_day_total_idx").on(t.day, t.total),
  ],
);

export const pickCounts = pgTable(
  "pick_counts",
  {
    day: integer("day").notNull(),
    answerId: integer("answer_id").notNull(),
    count: bigint("count", { mode: "number" }).notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.answerId] })],
);

export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  day: integer("day").notNull(),
  slot: integer("slot").notNull(),
  versionId: integer("version_id").notNull(),
  typed: text("typed").notNull(),
  status: text("status").notNull().default("new"),
  createdAt: createdAt(),
});

export const suggestions = pgTable("suggestions", {
  id: serial("id").primaryKey(),
  text: text("text").notNull(),
  status: text("status").notNull().default("new"),
  createdAt: createdAt(),
});

export const ratings = pgTable(
  "ratings",
  {
    day: integer("day").notNull(),
    deviceId: uuid("device_id").notNull(),
    stars: smallint("stars").notNull(),
  },
  (t) => [primaryKey({ columns: [t.day, t.deviceId] }), check("ratings_stars_range", sql`${t.stars} between 1 and 5`)],
);

export const practiceGuesses = pgTable("practice_guesses", {
  id: serial("id").primaryKey(),
  versionId: integer("version_id").notNull(),
  typed: text("typed").notNull(),
  answerId: integer("answer_id"),
  createdAt: createdAt(),
});
