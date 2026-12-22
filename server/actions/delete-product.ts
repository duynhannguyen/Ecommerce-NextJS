"use server";

import { adminAction } from "../safe-action";
import z from "zod";
import { db } from "..";
import { Product } from "../schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export const deleteProduct = adminAction
  .schema(
    z.object({
      id: z.number(),
    })
  )
  .action(async ({ parsedInput: { id } }) => {
    try {
      const data = await db
        .delete(Product)
        .where(eq(Product.id, id))
        .returning();
      revalidatePath("/dashboard/products");
      return { success: `Product ${data[0].title} has been deleted ` };
    } catch (error) {
      return { error: "Failed to delete product" };
    }
  });
