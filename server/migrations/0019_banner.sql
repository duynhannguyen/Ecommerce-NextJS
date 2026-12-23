CREATE TABLE IF NOT EXISTS "banner" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"title" text,
	"buttonLabel" text,
	"href" text NOT NULL,
	"imageUrl" text NOT NULL,
	"mobileImageUrl" text,
	"alt" text,
	"color" text DEFAULT 'blue' NOT NULL,
	"startsAt" timestamp with time zone,
	"endsAt" timestamp with time zone,
	"active" boolean DEFAULT true NOT NULL,
	"order" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "banner_order_idx" ON "banner" USING btree ("order","id");--> statement-breakpoint
-- Added by hand: drizzle-kit 0.22 does not generate CHECK constraints.
ALTER TABLE "banner" ADD CONSTRAINT "banner_kind_check" CHECK ("kind" IN ('text', 'image'));--> statement-breakpoint
ALTER TABLE "banner" ADD CONSTRAINT "banner_color_check" CHECK ("color" IN ('blue', 'ink', 'pink', 'mint', 'yellow'));
