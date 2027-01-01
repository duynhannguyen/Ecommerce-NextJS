import "server-only";
import { eq } from "drizzle-orm";
import type { Db } from "../db-types";
import { orderProduct } from "../schema";
import { logFailure } from "./log-failure";

/**
 * Stripe sends the receipt of a paid order, but never sees an order of 0 ₫. It
 * never throws: the order is saved, and the customer can see it on the site.
 */
export async function sendFreeReceipt(db: Db, orderId: number, email: string) {
  try {
    const lines = await db
      .select({
        title: orderProduct.title,
        variantName: orderProduct.variantName,
        quantity: orderProduct.quantity,
      })
      .from(orderProduct)
      .where(eq(orderProduct.orderId, orderId))
      .orderBy(orderProduct.id);
    // Here, because Resend throws without a key. A shop without email still sells.
    const { sendFreeOrderEmail } = await import("../actions/email");
    await sendFreeOrderEmail(email, orderId, lines);
  } catch (error) {
    logFailure("Could not send the email of a free order", orderId, error);
  }
}
