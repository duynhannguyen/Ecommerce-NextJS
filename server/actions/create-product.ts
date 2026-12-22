"use server";

import { ProductSchema } from "@/types/product-shema";
import { adminAction } from "../safe-action";
import { db } from "..";
import { eq } from "drizzle-orm";
import { Product } from "../schema";
import { revalidateProduct } from "../catalog/revalidate";

const createProduct = adminAction
  .schema(ProductSchema)
  .action(async ({ parsedInput: { descriptions, id, title, price } }) => {
    const Numberprice = parseInt(price.replace(/\./g, ""), 10);

    if (isNaN(Numberprice) || Numberprice < 0) {
      return { error: "Invalid Price" };
    }

    if (id) {
      const [updated] = await db
        .update(Product)
        .set({ description: descriptions, title, price: Numberprice })
        .where(eq(Product.id, id))
        .returning();
      if (!updated) return { error: "Product not found!" };
      await revalidateProduct(db, id);
      return { success: `Product ${updated.title} has been updated ` };
    }

    const [created] = await db
      .insert(Product)
      .values({ title, description: descriptions, price: Numberprice })
      .returning();
    await revalidateProduct(db, created.id);
    return { success: `Product ${created.title} has been created ` };
  });

export { createProduct };
