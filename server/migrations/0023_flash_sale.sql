CREATE TABLE IF NOT EXISTS "flashSale" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"startsAt" timestamp with time zone NOT NULL,
	"endsAt" timestamp with time zone NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "flashSaleItem" (
	"id" serial PRIMARY KEY NOT NULL,
	"saleId" integer NOT NULL,
	"productId" integer NOT NULL,
	"salePrice" integer NOT NULL,
	"slots" integer,
	"taken" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orderProduct" ADD COLUMN IF NOT EXISTS "flashSaleItemId" integer;--> statement-breakpoint
ALTER TABLE "orderProduct" ADD COLUMN IF NOT EXISTS "listPrice" integer;--> statement-breakpoint
ALTER TABLE "orderProduct" ADD COLUMN IF NOT EXISTS "flashReserved" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "flashSaleItem" ADD CONSTRAINT "flashSaleItem_saleId_flashSale_id_fk" FOREIGN KEY ("saleId") REFERENCES "public"."flashSale"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "flashSaleItem" ADD CONSTRAINT "flashSaleItem_productId_product_id_fk" FOREIGN KEY ("productId") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "flash_sale_item_sale_product" ON "flashSaleItem" USING btree ("saleId","productId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "flash_sale_item_product_idx" ON "flashSaleItem" USING btree ("productId");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "orderProduct" ADD CONSTRAINT "orderProduct_flashSaleItemId_flashSaleItem_id_fk" FOREIGN KEY ("flashSaleItemId") REFERENCES "public"."flashSaleItem"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

--> statement-breakpoint
-- Added by hand: drizzle-kit 0.22 does not generate CHECK constraints.
-- IF NOT EXISTS: a database can have these objects from before the renumbering.
DO $$ BEGIN
 ALTER TABLE "flashSale" ADD CONSTRAINT "flash_sale_range_check" CHECK ("endsAt" > "startsAt");
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "flashSaleItem" ADD CONSTRAINT "flash_sale_item_price_check" CHECK ("salePrice" > 0);
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "flashSaleItem" ADD CONSTRAINT "flash_sale_item_taken_check" CHECK ("taken" >= 0 AND ("slots" IS NULL OR "taken" <= "slots"));
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

