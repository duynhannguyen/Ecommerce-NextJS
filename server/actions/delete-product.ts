"use server";

import { adminAction } from "../safe-action";
import z from "zod";
import { db } from "..";
import { Product, flashSaleItem } from "../schema";
import { eq } from "drizzle-orm";
import {
  HAS_ORDERS_ERROR,
  hasOrders,
  isForeignKeyError,
} from "../catalog/guards";
import { productPages, revalidateCatalog } from "../catalog/revalidate";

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
      const [inSale] = await db
        .select({ id: flashSaleItem.id })
        .from(flashSaleItem)
        .where(eq(flashSaleItem.productId, id))
        .limit(1);
      if (inSale) {
        return {
          error:
            "Sản phẩm này nằm trong một đợt flash sale. Bạn bỏ nó khỏi đợt trước nhé.",
        };
      }
      const pages = await productPages(db, id);
      const data = await db
        .delete(Product)
        .where(eq(Product.id, id))
        .returning();
      revalidateCatalog(pages);
      return { success: `Đã xóa sản phẩm ${data[0].title}.` };
    } catch (error) {
      if (isForeignKeyError(error)) return { error: HAS_ORDERS_ERROR };
      return { error: "Không xóa được sản phẩm." };
    }
  });

export { deleteProduct };
