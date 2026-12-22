"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { SetOrderStatusSchema } from "@/types/order-status-schema";
import { db } from "..";
import { revalidateProduct } from "../catalog/revalidate";
import { orderDeps } from "../orders/deps";
import { logFailure } from "../orders/log-failure";
import { changeOrderStatus } from "../orders/transition";
import { adminAction } from "../safe-action";
import { orderProduct } from "../schema";

/** The pages that show this order, and its products if the stock changed. */
async function revalidateOrder(orderId: number, cancelled: boolean) {
  revalidatePath("/dashboard/manage-orders");
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard/analytics");
  // A cancel puts stock back, which the shop pages show.
  if (!cancelled) return;
  const bought = await db
    .selectDistinct({ productId: orderProduct.productId })
    .from(orderProduct)
    .where(eq(orderProduct.orderId, orderId));
  for (const { productId } of bought) {
    await revalidateProduct(db, productId);
  }
}

const setOrderStatus = adminAction
  .schema(SetOrderStatusSchema)
  .action(async ({ parsedInput: { orderId, to } }) => {
    const result = await changeOrderStatus(orderDeps, orderId, to);
    if (!result.ok) {
      // The order is not as the admin saw it: show it as it is now.
      revalidatePath("/dashboard/manage-orders");
      return { error: result.message };
    }

    try {
      await revalidateOrder(orderId, to === "cancelled");
    } catch (error) {
      // The change is saved, so this is still a success.
      logFailure("Could not revalidate after a status change", orderId, error);
    }
    return { success: result.message };
  });

export { setOrderStatus };
