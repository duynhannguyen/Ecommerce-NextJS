import "server-only";
import { eq } from "drizzle-orm";
import type { Db } from "../db-types";
import { Product, orderProduct } from "../schema";

export const HAS_ORDERS_ERROR =
  "Mục này đã có đơn hàng nên không xóa được. Bạn có thể ẩn nó.";

/** Sold items must stay, so that old orders keep their rows. */
export async function hasOrders(
  db: Db,
  target: { productId: number } | { variantId: number }
): Promise<boolean> {
  const rows = await db
    .select({ id: orderProduct.id })
    .from(orderProduct)
    .where(
      "productId" in target
        ? eq(orderProduct.productId, target.productId)
        : eq(orderProduct.productVariantId, target.variantId)
    )
    .limit(1);
  return rows.length > 0;
}

/**
 * A sale after `hasOrders` makes the delete break a `restrict` foreign key.
 * Postgres reports that as 23503, and as 23001 from version 18.
 */
export const isForeignKeyError = (error: unknown) =>
  ["23503", "23001"].includes((error as { code?: string } | null)?.code ?? "");

export const CATEGORY_HAS_PRODUCTS_ERROR =
  "Danh mục còn sản phẩm nên chưa xóa được.";

export async function categoryHasProducts(db: Db, categoryId: number) {
  const rows = await db
    .select({ id: Product.id })
    .from(Product)
    .where(eq(Product.categoryId, categoryId))
    .limit(1);
  return rows.length > 0;
}
