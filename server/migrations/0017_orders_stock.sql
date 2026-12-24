ALTER TABLE "orderProduct" DROP CONSTRAINT "orderProduct_productVariantId_productVariants_id_fk";
--> statement-breakpoint
ALTER TABLE "orderProduct" DROP CONSTRAINT "orderProduct_productId_product_id_fk";
--> statement-breakpoint
ALTER TABLE "product" ADD COLUMN "hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orderProduct" ADD COLUMN "unitPrice" integer;--> statement-breakpoint
ALTER TABLE "orderProduct" ADD COLUMN "title" text;--> statement-breakpoint
ALTER TABLE "orderProduct" ADD COLUMN "variantName" text;--> statement-breakpoint
ALTER TABLE "orderProduct" ADD COLUMN "image" text;--> statement-breakpoint
ALTER TABLE "orderProduct" ADD COLUMN "reservedQuantity" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "amount" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "discountAmount" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "expiresAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "fingerprint" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "recipientName" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "address" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "couponHeld" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "updatedAt" timestamp with time zone DEFAULT now();--> statement-breakpoint
ALTER TABLE "productVariants" ADD COLUMN "hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "productVariants" ADD COLUMN "stock" integer;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "orderProduct" ADD CONSTRAINT "orderProduct_productVariantId_productVariants_id_fk" FOREIGN KEY ("productVariantId") REFERENCES "public"."productVariants"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "orderProduct" ADD CONSTRAINT "orderProduct_productId_product_id_fk" FOREIGN KEY ("productId") REFERENCES "public"."product"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "orders_one_waiting" ON "orders" USING btree ("userId") WHERE status = 'awaiting_payment';--> statement-breakpoint
-- Added by hand: drizzle-kit 0.22 does not generate CHECK constraints.
ALTER TABLE "productVariants" ADD CONSTRAINT "stock_not_negative" CHECK ("stock" IS NULL OR "stock" >= 0);
