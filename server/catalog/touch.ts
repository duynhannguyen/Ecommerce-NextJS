import "server-only";
import { eq } from "drizzle-orm";
import type { Db } from "../db-types";
import { Product } from "../schema";

/** For a change to a variant: the product page changed too. */
export async function touchProduct(db: Db, productId: number) {
  await db
    .update(Product)
    .set({ updated: new Date() })
    .where(eq(Product.id, productId));
}
