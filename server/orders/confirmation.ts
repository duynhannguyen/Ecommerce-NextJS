import "server-only";
import { and, eq } from "drizzle-orm";
import { normalizeStatus, type OrderStatus } from "@/lib/order-status";
import { orders } from "../schema";
import type { OrderDeps } from "./deps";
import { logFailure } from "./log-failure";
import { settlePayment } from "./settle";

export type Confirmation =
  /** justPaid: the order did not move on yet, so the cart can still hold it. */
  | { view: "paid"; orderId: number; justPaid: boolean }
  | { view: "processing" }
  | { view: "unpaid" }
  /** Stripe did not answer. The customer must not be told to pay again. */
  | { view: "unknown" };

const PAID: OrderStatus[] = ["paid", "shipping", "completed"];

const paid = (orderId: number, status: OrderStatus): Confirmation => ({
  view: "paid",
  orderId,
  justPaid: status === "paid",
});

/** What to show after the return from Stripe. Only for the order's owner. */
export async function getConfirmation(
  d: OrderDeps,
  userId: string,
  paymentIntentId: unknown
): Promise<Confirmation> {
  if (typeof paymentIntentId !== "string" || !paymentIntentId) {
    return { view: "unpaid" };
  }
  const [order] = await d.db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.paymentIntentId, paymentIntentId),
        eq(orders.userId, userId)
      )
    );
  if (!order) return { view: "unpaid" };

  const saved = normalizeStatus(order.status);
  if (PAID.includes(saved)) return paid(order.id, saved);

  try {
    const settled = await settlePayment(d, paymentIntentId);
    if (settled && PAID.includes(settled.status)) {
      return paid(order.id, settled.status);
    }
    const intent = await d.stripe.get(paymentIntentId);
    return { view: intent?.status === "processing" ? "processing" : "unpaid" };
  } catch (error) {
    logFailure("Could not check a payment", order.id, error);
    return { view: "unknown" };
  }
}
