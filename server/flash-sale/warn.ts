import "server-only";
import { and, asc, eq, gt, gte } from "drizzle-orm";
import { formatPrice } from "@/lib/format-price";
import type { Db } from "../db-types";
import { flashSale, flashSaleItem } from "../schema";

/**
 * A warning for the admin, or null. It is for a new list price that is not
 * above the sale price of a sale that runs or is next: the customer then pays
 * the list price, which is lower, and sees no discount.
 */
export async function salePriceWarning(
  db: Db,
  productId: number,
  listPrice: number,
  now: Date
): Promise<string | null> {
  const [item] = await db
    .select({ salePrice: flashSaleItem.salePrice })
    .from(flashSaleItem)
    .innerJoin(flashSale, eq(flashSale.id, flashSaleItem.saleId))
    .where(
      and(
        eq(flashSaleItem.productId, productId),
        eq(flashSale.active, true),
        gt(flashSale.endsAt, now),
        gte(flashSaleItem.salePrice, listPrice)
      )
    )
    .orderBy(asc(flashSale.startsAt))
    .limit(1);
  if (!item) return null;
  return `Sản phẩm này đang có giá sale ${formatPrice(item.salePrice)}. Khách sẽ trả giá thấp hơn.`;
}
