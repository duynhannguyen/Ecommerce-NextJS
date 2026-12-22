"use server";

import { db } from "@/server";
import { requireAdmin } from "@/server/require-admin";
import { Product } from "@/server/schema";
import { eq } from "drizzle-orm";

export async function getProduct(id: number) {
  await requireAdmin();
  try {
    const product = await db.query.Product.findFirst({
      where: eq(Product.id, id),
      columns: {
        title: true,
        description: true,
        price: true,
        categoryId: true,
        slug: true,
        author: true,
        publisher: true,
        brand: true,
        gtin: true,
      },
    });

    if (!product) throw new Error("Product not found");
    return { success: product };
  } catch (error) {
    return { error: "Không mở được sản phẩm này." };
  }
}
