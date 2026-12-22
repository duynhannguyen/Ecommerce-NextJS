import "server-only";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { Db } from "../db-types";
import { productVariants } from "../schema";

/** Every page of a product also lists its sibling variants. */
export async function revalidateProduct(db: Db, productId: number) {
  const variants = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(eq(productVariants.productId, productId));
  revalidatePath("/");
  revalidatePath("/dashboard/products");
  for (const { id } of variants) revalidatePath(`/products/${id}`);
}
