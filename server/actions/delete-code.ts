"use server";

import { adminAction } from "../admin-action";
import { z } from "zod";
import { db } from "..";
import { discountCode } from "../schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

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
      return { success: `Coupon ${deletingCode[0].code} has been deleted ` };
    } catch (error) {
      return { error: `Failed to delete coupon ` };
    }
  });

// Not "export const": Next.js 14 then makes the handler below it a public
// endpoint of its own, which skips the schema and the permission check.
export { deleteDiscountCode };
