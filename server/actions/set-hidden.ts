"use server";

import { eq } from "drizzle-orm";
import { SetHiddenSchema } from "@/types/variant-schema";
import { db } from "..";
import { revalidateProduct } from "../catalog/revalidate";
import { touchProduct } from "../catalog/touch";
import { adminAction } from "../safe-action";
import { Product, productVariants } from "../schema";

const setHidden = adminAction
  .schema(SetHiddenSchema)
  .action(async ({ parsedInput: { kind, id, hidden } }) => {
    // Hiding a product leaves each variant's own value, so showing the product
    // again brings back the same variants.
    const [saved] =
      kind === "product"
        ? await db
            .update(Product)
            .set({ hidden })
            .where(eq(Product.id, id))
            .returning({ productId: Product.id })
        : await db
            .update(productVariants)
            .set({ hidden })
            .where(eq(productVariants.id, id))
            .returning({ productId: productVariants.productId });
    if (!saved) return { error: "Không tìm thấy mục này." };

    // A product update dates itself; a variant update does not.
    if (kind === "variant") await touchProduct(db, saved.productId);
    await revalidateProduct(db, saved.productId);
    const name = kind === "product" ? "sản phẩm" : "phân loại";
    return { success: `Đã ${hidden ? "ẩn" : "hiện"} ${name}.` };
  });

export { setHidden };
