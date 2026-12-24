"use server";

import { adminAction } from "../safe-action";
import { z } from "zod";
import { db } from "..";
import { discountCode } from "../schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { isForeignKeyError } from "../catalog/guards";

const deleteDiscountCode = adminAction
  .schema(
    z.object({
      id: z.string(),
    })
  )
  .action(async ({ parsedInput: { id } }) => {
    try {
      const deletingCode = await db
        .delete(discountCode)
        .where(eq(discountCode.id, id))
        .returning();
      revalidatePath("/dashboard/coupon");
      // The product pages list the coupons.
      revalidatePath("/san-pham/[slug]", "page");
      return { success: `Đã xóa mã ${deletingCode[0].code}.` };
    } catch (error) {
      if (isForeignKeyError(error)) {
        return {
          error:
            "Mã này đã có đơn hàng dùng nên không xóa được. Bạn có thể tắt nó.",
        };
      }
      return { error: "Không xóa được mã." };
    }
  });

export { deleteDiscountCode };
