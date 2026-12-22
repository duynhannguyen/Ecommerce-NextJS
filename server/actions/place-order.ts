"use server";

import { PlaceOrderSchema } from "@/types/place-order-schema";
import { orderDeps } from "../orders/deps";
import { placeOrder as holdOrder } from "../orders/place";
import { userAction } from "../safe-action";

/** Holds the stock and returns what the browser needs to pay. */
const placeOrder = userAction
  .schema(PlaceOrderSchema)
  .action(async ({ parsedInput, ctx }) => {
    const result = await holdOrder(orderDeps, {
      ...parsedInput,
      userId: ctx.userId,
      email: ctx.email,
    });
    if (result.ok) {
      const { orderId, clientSecret, amount } = result;
      return { success: { orderId, clientSecret, amount } };
    }
    const { message, quote, paidOrderId, cartPaid } = result;
    return { error: message, quote, paidOrderId, cartPaid };
  });

export { placeOrder };
