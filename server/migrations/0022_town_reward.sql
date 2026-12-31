CREATE TABLE IF NOT EXISTS "rewardClaim" (
	"userId" text NOT NULL,
	"milestone" text NOT NULL,
	"codeId" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rewardClaim_userId_milestone_pk" PRIMARY KEY("userId","milestone")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rewardSetting" (
	"milestone" text PRIMARY KEY NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"amount" integer NOT NULL,
	"minOrder" integer NOT NULL,
	"days" integer NOT NULL,
	"monthlyLimit" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "discountCode" ADD COLUMN "ownerId" text;--> statement-breakpoint
ALTER TABLE "discountCode" ADD COLUMN "minOrder" integer;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "rewardClaim" ADD CONSTRAINT "rewardClaim_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "rewardClaim" ADD CONSTRAINT "rewardClaim_codeId_discountCode_id_fk" FOREIGN KEY ("codeId") REFERENCES "public"."discountCode"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reward_claim_month_idx" ON "rewardClaim" USING btree ("milestone","createdAt");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "discountCode" ADD CONSTRAINT "discountCode_ownerId_user_id_fk" FOREIGN KEY ("ownerId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

--> statement-breakpoint
-- Added by hand: drizzle-kit 0.22 does not generate CHECK constraints.
DO $$ BEGIN
 ALTER TABLE "rewardSetting" ADD CONSTRAINT "reward_values_check" CHECK ("amount" > 0 AND "minOrder" >= "amount" + 15000 AND "days" > 0 AND "monthlyLimit" > 0);
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
-- Added by hand: a claim locks the row of its milestone, so both must exist.
-- Both are off until an admin turns them on.
INSERT INTO "rewardSetting" ("milestone", "amount", "minOrder", "days", "monthlyLimit") VALUES
 ('first-trip', 10000, 100000, 14, 100),
 ('collection', 20000, 200000, 14, 100)
ON CONFLICT DO NOTHING;
