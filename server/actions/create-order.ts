"use server";

import { CreateOrderSchema } from "@/types/order-schema";
import { createSafeActionClient } from "next-safe-action";
import { auth } from "../auth";
import { db } from "..";
import { discountCodeOrder, orderProduct, orders } from "../schema";

const action = createSafeActionClient();

const createOrder = action
  .schema(CreateOrderSchema)
  .action(
    async ({
      parsedInput: { product, status, total, paymentIntentId, discountCodeId },
    }) => {
      const user = await auth();

      if (!user) {
        return { error: "User not found" };
      }
      try {
        const order = await db
          .insert(orders)
          .values({
            status,
            total,
            userId: user.user.id,
            paymentIntentId,
          })
          .returning();

        const orderProducts = product.map(async (orderItem) => {
          const newOrderProduct = await db.insert(orderProduct).values({
            quantity: orderItem.quantity,
            orderId: order[0].id,
            productId: orderItem.productId,
            productVariantId: orderItem.variantId,
          });
        });
        if (discountCodeId) {
          const orderDiscountCode = await db.insert(discountCodeOrder).values({
            orderId: order[0].id,
            discountCodeId,
          });
        }
        return { success: "Order has been added" };
      } catch (error) {
        console.log("error", error);
        return { error: "Something went wrong, Please try again" };
      }
    }
  );

// Not "export const": Next.js 14 then makes the handler below it a public
// endpoint of its own, which skips the schema and the permission check.
export { createOrder };
