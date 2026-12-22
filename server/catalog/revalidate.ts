import "server-only";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { Db } from "../db-types";
import { productVariants } from "../schema";

/** Read the ids before a delete: after it they are gone. */
export async function variantIdsOf(db: Db, productId: number) {
  const variants = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(eq(productVariants.productId, productId));
  return variants.map(({ id }) => id);
}

export function revalidateVariantPages(variantIds: number[]) {
  revalidatePath("/");
  revalidatePath("/dashboard/products");
  for (const id of variantIds) revalidatePath(`/products/${id}`);
}

/** Every page of a product also lists its sibling variants. */
export async function revalidateProduct(db: Db, productId: number) {
  revalidateVariantPages(await variantIdsOf(db, productId));
}
