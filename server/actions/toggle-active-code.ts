"use server";

import { adminAction } from "../admin-action";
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
      return {
        success: `Coupon ${data[0].code} has been ${
          status ? "deactive" : "active"
        } successfully `,
      };
    } catch (error) {
      return { error: `Failed to ${status ? "deactive" : "active"} coupon  ` };
    }
  });

// Not "export const": Next.js 14 then makes the handler below it a public
// endpoint of its own, which skips the schema and the permission check.
export { toggleActiveCode };
