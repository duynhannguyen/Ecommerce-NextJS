import "server-only";
import { and, eq } from "drizzle-orm";
import { normalizeStatus, type OrderStatus } from "@/lib/order-status";
import { parseId } from "@/lib/parse-id";
import { orders } from "../schema";
import type { OrderDeps } from "./deps";
import { logFailure } from "./log-failure";
import { settlePayment } from "./settle";

export type Confirmation =
  | { view: "paid"; orderId: number }
  /** The shop has the money, but the order did not take it: refund by hand. */
  | { view: "review"; orderId: number }
  | { view: "processing" }
  | { view: "unpaid" }
  /** Stripe did not answer. The customer must not be told to pay again. */
  | { view: "unknown" };

const PAID: OrderStatus[] = ["paid", "shipping", "completed"];

/** For an order with nothing to pay. Only for the order's owner. */
export async function getFreeConfirmation(
  d: OrderDeps,
  userId: string,
  value: unknown
): Promise<Confirmation> {
  const orderId = typeof value === "string" ? parseId(value) : null;
  if (!orderId) return { view: "unpaid" };
  const [order] = await d.db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)));
  // An order with a price is confirmed by its PaymentIntent only.
  if (order?.amount !== 0 || !PAID.includes(normalizeStatus(order.status))) {
    return { view: "unpaid" };
  }
  return { view: "paid", orderId: order.id };
}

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

  const paid: Confirmation = { view: "paid", orderId: order.id };
  if (PAID.includes(normalizeStatus(order.status))) return paid;

  try {
    // Read before settling: "succeeded" here and still not paid after it is
    // not a payment that arrived between the two calls.
    const intent = await d.stripe.get(paymentIntentId);
    const settled = await settlePayment(d, paymentIntentId);
    if (settled && PAID.includes(settled.status)) return paid;
    if (intent?.status === "succeeded") {
      return { view: "review", orderId: order.id };
    }
    return { view: intent?.status === "processing" ? "processing" : "unpaid" };
  } catch (error) {
    logFailure("Could not check a payment", order.id, error);
    return { view: "unknown" };
  }
}
