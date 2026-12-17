ALTER TABLE "question_versions" ADD COLUMN "text" text;--> statement-breakpoint
ALTER TABLE "question_versions" ADD COLUMN "type" "question_type";--> statement-breakpoint
ALTER TABLE "question_versions" ADD COLUMN "limit_text" text;--> statement-breakpoint
ALTER TABLE "question_versions" ADD COLUMN "source_notes" text;--> statement-breakpoint
UPDATE "question_versions" v SET "text" = q."text", "type" = q."type", "limit_text" = q."limit_text", "source_notes" = q."source_notes" FROM "questions" q WHERE q."id" = v."question_id";--> statement-breakpoint
ALTER TABLE "question_versions" ALTER COLUMN "text" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "question_versions" ALTER COLUMN "type" SET NOT NULL;
