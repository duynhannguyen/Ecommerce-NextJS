"use server";

import { PlaceOrderSchema } from "@/types/place-order-schema";
import { revalidateStock } from "../catalog/revalidate";
import { orderDeps } from "../orders/deps";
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
      return { success: { orderId, clientSecret, amount } };
    }
    const { message, quote, paidOrderId, cartPaid } = result;
    return { error: message, quote, paidOrderId, cartPaid };
  });

export { placeOrder };
