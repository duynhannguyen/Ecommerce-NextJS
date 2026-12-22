import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { normalizeStatus, type OrderStatus } from "@/lib/order-status";
import { orders } from "../schema";
import type { OrderDeps } from "./deps";

/** The old checkout writes "pending" until the new one replaces it. */
const UNPAID = ["awaiting_payment", "pending"];

/**
 * Marks the order of a successful PaymentIntent as paid. Safe to call again.
 * Returns the order's status, or null if no order has this PaymentIntent.
 */
export async function settlePayment(
  d: OrderDeps,
  paymentIntentId: string
): Promise<{ orderId: number; status: OrderStatus } | null> {
  const find = async () =>
    (
      await d.db
        .select()
        .from(orders)
        .where(eq(orders.paymentIntentId, paymentIntentId))
    )[0];

  const order = await find();
  if (!order) return null;
  const unchanged = {
    orderId: order.id,
    status: normalizeStatus(order.status),
  };

  const intent = await d.stripe.get(paymentIntentId);
  if (intent?.status !== "succeeded") return unchanged;
  if (order.amount !== null && order.amount !== intent.amount) {
    console.error("Paid amount differs from the order", { orderId: order.id });
    return unchanged;
  }

  const paid = await d.db
    .update(orders)
    .set({ status: "paid", receiptURL: intent.receiptUrl, updatedAt: d.now() })
    .where(and(eq(orders.id, order.id), inArray(orders.status, UNPAID)))
    .returning({ id: orders.id });
  if (paid.length > 0) return { orderId: order.id, status: "paid" };

  // Another call wrote first, or the order ended without this payment.
  const current = await find();
  if (current.status === "expired" || current.status === "cancelled") {
    console.error("Payment succeeded for a closed order", {
      orderId: order.id,
    });
  }
  return { orderId: order.id, status: normalizeStatus(current.status) };
}
