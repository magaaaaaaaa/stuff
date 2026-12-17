CREATE TYPE "public"."answer_level" AS ENUM('obvious', 'solid', 'rare', 'deep', 'gem');--> statement-breakpoint
CREATE TYPE "public"."question_status" AS ENUM('draft', 'review', 'approved');--> statement-breakpoint
CREATE TYPE "public"."question_type" AS ENUM('filter', 'property', 'wordplay', 'category', 'specialist');--> statement-breakpoint
CREATE TABLE "answers" (
	"id" serial PRIMARY KEY NOT NULL,
	"version_id" integer NOT NULL,
	"canonical" text NOT NULL,
	"aliases" text[] DEFAULT '{}'::text[] NOT NULL,
	"level" "answer_level" NOT NULL,
	"gem_note" text,
	"surname_alone" boolean DEFAULT false NOT NULL,
	"keys" text[] DEFAULT '{}'::text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE "day_slots" (
	"day" integer NOT NULL,
	"slot" integer NOT NULL,
	"version_id" integer NOT NULL,
	CONSTRAINT "day_slots_day_slot_pk" PRIMARY KEY("day","slot"),
	CONSTRAINT "day_slots_slot_range" CHECK ("day_slots"."slot" between 0 and 6)
);
--> statement-breakpoint
CREATE TABLE "finished_runs" (
	"day" integer NOT NULL,
	"device_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"total" integer NOT NULL,
	"per_q" integer[] NOT NULL,
	"answer_ids" integer[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "finished_runs_day_device" UNIQUE("day","device_id")
);
--> statement-breakpoint
CREATE TABLE "pick_counts" (
	"day" integer NOT NULL,
	"answer_id" integer NOT NULL,
	"count" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "pick_counts_day_answer_id_pk" PRIMARY KEY("day","answer_id")
);
--> statement-breakpoint
CREATE TABLE "practice_guesses" (
	"id" serial PRIMARY KEY NOT NULL,
	"version_id" integer NOT NULL,
	"typed" text NOT NULL,
	"answer_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "question_versions" (
	"id" serial PRIMARY KEY NOT NULL,
	"question_id" integer NOT NULL,
	"version" integer NOT NULL,
	"approved_at" timestamp with time zone,
	CONSTRAINT "question_versions_question_version" UNIQUE("question_id","version")
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" serial PRIMARY KEY NOT NULL,
	"text" text NOT NULL,
	"type" "question_type" NOT NULL,
	"limit_text" text,
	"source_notes" text,
	"status" "question_status" DEFAULT 'draft' NOT NULL,
	"current_version_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ratings" (
	"day" integer NOT NULL,
	"device_id" uuid NOT NULL,
	"stars" smallint NOT NULL,
	CONSTRAINT "ratings_day_device_id_pk" PRIMARY KEY("day","device_id"),
	CONSTRAINT "ratings_stars_range" CHECK ("ratings"."stars" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"day" integer NOT NULL,
	"slot" integer NOT NULL,
	"version_id" integer NOT NULL,
	"typed" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "suggestions" (
	"id" serial PRIMARY KEY NOT NULL,
	"text" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "answers" ADD CONSTRAINT "answers_version_id_question_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."question_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_slots" ADD CONSTRAINT "day_slots_version_id_question_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."question_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_versions" ADD CONSTRAINT "question_versions_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "answers_version_idx" ON "answers" USING btree ("version_id");--> statement-breakpoint
CREATE INDEX "finished_runs_day_total_idx" ON "finished_runs" USING btree ("day","total");