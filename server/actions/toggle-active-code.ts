"use server";

import { adminAction } from "../safe-action";
import { z } from "zod";
import { db } from "..";
import { discountCode } from "../schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

const toggleActiveCode = adminAction
  .schema(
    z.object({
      id: z.string(),
      status: z.boolean(),
    })
  )
  .action(async ({ parsedInput: { id, status } }) => {
    try {
      const data = await db
        .update(discountCode)
        .set({
          isActive: !status,
        })
        .where(eq(discountCode.id, id))
        .returning();
      revalidatePath("/dashboard/coupon");
      // The codes that customers earned in town.
      revalidatePath("/dashboard/town");
      // The product pages list the coupons.
      revalidatePath("/product/[slug]", "page");
      return { success: `Đã ${status ? "tắt" : "bật"} mã ${data[0].code}.` };
    } catch (error) {
      return { error: `Chưa ${status ? "tắt" : "bật"} được mã.` };
    }
  });

export { toggleActiveCode };
