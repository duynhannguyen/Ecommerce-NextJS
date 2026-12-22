"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { SetOrderStatusSchema } from "@/types/order-status-schema";
import { db } from "..";
import { revalidateProduct } from "../catalog/revalidate";
import { orderDeps } from "../orders/deps";
import { changeOrderStatus } from "../orders/transition";
import { adminAction } from "../safe-action";
import { orderProduct } from "../schema";

export const setOrderStatus = adminAction
  .schema(SetOrderStatusSchema)
  .action(async ({ parsedInput: { orderId, to } }) => {
    const result = await changeOrderStatus(orderDeps, orderId, to);
    if (!result.ok) return { error: result.message };

    revalidatePath("/dashboard/manage-orders");
    revalidatePath("/dashboard/orders");
    revalidatePath("/dashboard/analytics");
    // A cancel puts stock back, which the shop pages show.
    if (to === "cancelled") {
      const bought = await db
        .selectDistinct({ productId: orderProduct.productId })
        .from(orderProduct)
        .where(eq(orderProduct.orderId, orderId));
      for (const { productId } of bought) {
        await revalidateProduct(db, productId);
      }
    }
    return { success: result.message };
  });
