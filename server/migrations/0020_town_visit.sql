CREATE TABLE IF NOT EXISTS "townVisit" (
	"id" uuid PRIMARY KEY NOT NULL,
	"userId" text,
	"startedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"seconds" integer DEFAULT 0 NOT NULL,
	"added" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "townVisit" ADD CONSTRAINT "townVisit_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "town_visit_started_idx" ON "townVisit" USING btree ("startedAt");