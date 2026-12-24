import "server-only";
import { eq, inArray, sum } from "drizzle-orm";
import type { Db } from "../db-types";
import { orderProduct, orders } from "../schema";

/**
 * Items that open orders took out of the stock. The stock column no longer
 * counts them, but they are still in the shop.
 */
export async function heldByVariant(db: Db): Promise<Map<number, number>> {
  const rows = await db
    .select({
      variantId: orderProduct.productVariantId,
      held: sum(orderProduct.reservedQuantity).mapWith(Number),
    })
    .from(orderProduct)
    .innerJoin(orders, eq(orders.id, orderProduct.orderId))
    .where(inArray(orders.status, ["awaiting_payment", "paid"]))
    .groupBy(orderProduct.productVariantId);
  return new Map(
    rows.filter((row) => row.held > 0).map((row) => [row.variantId, row.held])
  );
}
