import "server-only";
import { eq } from "drizzle-orm";
import type { Db } from "../db-types";
import { errorKind } from "../orders/log-failure";
import { Product } from "../schema";

/**
 * For a change to a variant: the product page changed too. The change itself
 * is already saved, so a failure here must not look like a failed save.
 */
export async function touchProduct(db: Db, productId: number) {
  try {
    await db
      .update(Product)
      .set({ updated: new Date() })
      .where(eq(Product.id, productId));
  } catch (error) {
    console.error("Could not touch a product", {
      productId,
      ...errorKind(error),
    });
  }
}
