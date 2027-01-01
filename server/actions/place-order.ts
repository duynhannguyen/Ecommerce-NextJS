"use server";

import { waitUntil } from "@vercel/functions";
import { PlaceOrderSchema } from "@/types/place-order-schema";
import { revalidateStock } from "../catalog/revalidate";
import { orderDeps } from "../orders/deps";
import { sendFreeReceipt } from "../orders/free-receipt";
import { placeOrder as holdOrder } from "../orders/place";
import { userAction } from "../safe-action";

/** Holds the stock and returns what the browser needs to pay. */
const placeOrder = userAction
  .schema(PlaceOrderSchema)
  .action(async ({ parsedInput, ctx }) => {
    const stockChanged = new Set<number>();
    const input = { ...parsedInput, userId: ctx.userId, email: ctx.email };
    // A failed order can still have released an older one.
    const result = await holdOrder(orderDeps, input, stockChanged).finally(
      () => revalidateStock(orderDeps.db, stockChanged)
    );
    if (result.ok) {
      const { orderId, clientSecret, amount } = result;
      // The customer does not wait for the email.
      if (amount === 0 && ctx.email) {
        waitUntil(sendFreeReceipt(orderDeps.db, orderId, ctx.email));
      }
      return { success: { orderId, clientSecret, amount } };
    }
    const { message, quote, paidOrderId, cartPaid } = result;
    return { error: message, quote, paidOrderId, cartPaid };
  });

export { placeOrder };
