"use server";

import { adminAction } from "../admin-action";
import z from "zod";
import { db } from "..";
import { Product } from "../schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

const deleteProduct = adminAction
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

// Not "export const": Next.js 14 then makes the handler below it a public
// endpoint of its own, which skips the schema and the permission check.
export { deleteProduct };
