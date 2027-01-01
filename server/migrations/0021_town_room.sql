CREATE TABLE IF NOT EXISTS "craneClaim" (
	"userId" text NOT NULL,
	"day" text NOT NULL,
	"spot" integer NOT NULL,
	CONSTRAINT "craneClaim_userId_day_spot_pk" PRIMARY KEY("userId","day","spot")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "decorationOwned" (
	"userId" text NOT NULL,
	"item" text NOT NULL,
	CONSTRAINT "decorationOwned_userId_item_pk" PRIMARY KEY("userId","item")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "questClaim" (
	"userId" text NOT NULL,
	"day" text NOT NULL,
	CONSTRAINT "questClaim_userId_day_pk" PRIMARY KEY("userId","day")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "townProfile" (
	"userId" text PRIMARY KEY NOT NULL,
	"cranes" integer DEFAULT 0 NOT NULL,
	"look" text,
	"layout" jsonb,
	"shareCode" text,
	"showName" boolean DEFAULT false NOT NULL,
	"showBought" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "townProfile_shareCode_unique" UNIQUE("shareCode")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "craneClaim" ADD CONSTRAINT "craneClaim_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "decorationOwned" ADD CONSTRAINT "decorationOwned_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "questClaim" ADD CONSTRAINT "questClaim_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "townProfile" ADD CONSTRAINT "townProfile_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

--> statement-breakpoint
-- Added by hand: drizzle-kit 0.22 does not generate CHECK constraints.
DO $$ BEGIN
 ALTER TABLE "townProfile" ADD CONSTRAINT "town_cranes_not_negative" CHECK ("cranes" >= 0);
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
