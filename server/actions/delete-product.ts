"use server";

import { adminAction } from "../safe-action";
import z from "zod";
import { db } from "..";
import { Product } from "../schema";
import { eq } from "drizzle-orm";
import {
  HAS_ORDERS_ERROR,
  hasOrders,
  isForeignKeyError,
} from "../catalog/guards";
import { revalidateVariantPages, variantIdsOf } from "../catalog/revalidate";

const deleteProduct = adminAction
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
      const variantIds = await variantIdsOf(db, id);
      const data = await db
        .delete(Product)
        .where(eq(Product.id, id))
        .returning();
      revalidateVariantPages(variantIds);
      return { success: `Đã xóa sản phẩm ${data[0].title}.` };
    } catch (error) {
      if (isForeignKeyError(error)) return { error: HAS_ORDERS_ERROR };
      return { error: "Không xóa được sản phẩm." };
    }
  });

export { deleteProduct };
