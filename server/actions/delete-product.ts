"use server";

import { adminAction } from "../safe-action";
import z from "zod";
import { db } from "..";
import { Product } from "../schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  HAS_ORDERS_ERROR,
  hasOrders,
  isForeignKeyError,
} from "../catalog/guards";

export const deleteProduct = adminAction
  .schema(
    z.object({
      id: z.number(),
    })
  )
  .action(async ({ parsedInput: { id } }) => {
    try {
      if (await hasOrders(db, { productId: id })) {
        return { error: HAS_ORDERS_ERROR };
      }
      const data = await db
        .delete(Product)
        .where(eq(Product.id, id))
        .returning();
      revalidatePath("/dashboard/products");
      return { success: `Đã xóa sản phẩm ${data[0].title}.` };
    } catch (error) {
      if (isForeignKeyError(error)) return { error: HAS_ORDERS_ERROR };
      return { error: "Không xóa được sản phẩm." };
    }
  });
