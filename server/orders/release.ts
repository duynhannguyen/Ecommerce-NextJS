import "server-only";
import { and, asc, eq, isNotNull, isNull, lte, sql } from "drizzle-orm";
import type { Db } from "../db-types";
import {
  discountCode,
  discountCodeOrder,
  flashSaleItem,
  orderProduct,
  orders,
  productVariants,
} from "../schema";
import type { OrderDeps } from "./deps";
import { logFailure } from "./log-failure";
import { settlePayment } from "./settle";

/**
 * Gives back the stock and the coupon use that an order holds. Call it in the
 * transaction that changes the status, after the change succeeded. Returns the
 * products whose stock came back.
 */
export async function returnHold(tx: Db, orderId: number): Promise<number[]> {
  // Variant order, like placeOrder, so two transactions cannot deadlock.
  const items = await tx
    .select()
    .from(orderProduct)
    .where(eq(orderProduct.orderId, orderId))
    .orderBy(asc(orderProduct.productVariantId));
  const restocked = new Set<number>();
  // Flash sale slots to give back, by sale item.
  const slots = new Map<number, number>();
  for (const item of items) {
    if (item.flashReserved > 0) {
      restocked.add(item.productId);
      // A deleted sale item left null: there is no count to correct.
      if (item.flashSaleItemId !== null) {
        slots.set(
          item.flashSaleItemId,
          (slots.get(item.flashSaleItemId) ?? 0) + item.flashReserved
        );
      }
    }
    if (item.reservedQuantity > 0) {
      restocked.add(item.productId);
      await tx
        .update(productVariants)
        .set({
          stock: sql`${productVariants.stock} + ${item.reservedQuantity}`,
        })
        .where(
          and(
            eq(productVariants.id, item.productVariantId),
            isNotNull(productVariants.stock)
          )
        );
    }
    if (item.reservedQuantity > 0 || item.flashReserved > 0) {
      await tx
        .update(orderProduct)
        .set({ reservedQuantity: 0, flashReserved: 0 })
        .where(eq(orderProduct.id, item.id));
    }
  }
  // After the stock rows and in item order, like placeOrder.
  for (const [itemId, quantity] of Array.from(slots).sort(
    ([a], [b]) => a - b
  )) {
    await tx
      .update(flashSaleItem)
      .set({ taken: sql`greatest(${flashSaleItem.taken} - ${quantity}, 0)` })
      .where(eq(flashSaleItem.id, itemId));
  }

  const released = await tx
    .update(orders)
    .set({ couponHeld: false })
    .where(and(eq(orders.id, orderId), eq(orders.couponHeld, true)))
    .returning({ id: orders.id });
  if (released.length === 0) return Array.from(restocked);
  const codes = await tx
    .select()
    .from(discountCodeOrder)
    .where(eq(discountCodeOrder.orderId, orderId));
  for (const { discountCodeId } of codes) {
    await tx
      .update(discountCode)
      .set({ uses: sql`greatest(${discountCode.uses} - 1, 0)` })
      .where(eq(discountCode.id, discountCodeId));
  }
  return Array.from(restocked);
}

/**
 * Ends an unpaid order. The PaymentIntent is cancelled before anything else.
 * Adds to `restocked` the products whose stock came back.
 */
export async function releaseOrder(
  d: OrderDeps,
  orderId: number,
  to: "expired" | "cancelled",
  restocked = new Set<number>()
): Promise<"released" | "paid" | "skipped"> {
  const [order] = await d.db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId));
  // The raw status: an old "pending" order holds nothing.
  if (!order || order.status !== "awaiting_payment") return "skipped";

  const { paymentIntentId } = order;
  if (paymentIntentId) {
    const result = await d.stripe.cancel(paymentIntentId);
    if (result === "succeeded") {
      const settled = await settlePayment(d, paymentIntentId);
      // The money is taken but the order stays open: someone must look at it.
      if (settled?.status !== "paid") {
        console.error("Paid order is stuck", { orderId });
      }
      return "paid";
    }
    if (result === "processing") return "skipped";
  }

  const released = await d.tx(async (tx) => {
    const rows = await tx
      .update(orders)
      .set({ status: to, updatedAt: d.now() })
      .where(
        and(
          eq(orders.id, orderId),
          eq(orders.status, "awaiting_payment"),
          // A PaymentIntent saved since the read is not cancelled yet.
          paymentIntentId ? undefined : isNull(orders.paymentIntentId)
        )
      )
      .returning({ id: orders.id });
    if (rows.length === 0) return null;
    return returnHold(tx, orderId);
  });
  // Only after the commit.
  if (released) {
    for (const productId of released) restocked.add(productId);
    return "released";
  }

  // Still waiting means a PaymentIntent appeared: cancel that one first.
  if (!paymentIntentId) return releaseOrder(d, orderId, to, restocked);
  return "skipped";
}

/** Releases holds past their time. One failing order does not stop the rest. */
export async function releaseExpiredOrders(
  d: OrderDeps,
  limit = 20,
  restocked = new Set<number>()
): Promise<number> {
  const expired = await d.db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(eq(orders.status, "awaiting_payment"), lte(orders.expiresAt, d.now()))
    )
    .orderBy(asc(orders.expiresAt))
    .limit(limit);

  let count = 0;
  for (const { id } of expired) {
    try {
      if ((await releaseOrder(d, id, "expired", restocked)) === "released") count++;
    } catch (error) {
      logFailure("Could not release an expired order", id, error);
    }
  }
  return count;
}
